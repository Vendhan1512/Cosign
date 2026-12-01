// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {BaseTest} from "./Base.t.sol";
import {CountersignVault} from "../src/CountersignVault.sol";

/// @notice v2.2 allocation tier (D): the agent may rebalance only TOWARD the owner's signed target
///         weights, still with both committee signatures, and without a profit claim.
contract AllocationTest is BaseTest {
    uint256 riskOfficerPk = 0x415C;
    address riskOfficer;
    CountersignVault v;
    uint8 constant D = 4;

    function setUp() public override {
        super.setUp();
        riskOfficer = vm.addr(riskOfficerPk);
        address[] memory assets = vault.assets(); // [whsk, weth]
        uint24[] memory fees = new uint24[](2);
        fees[0] = FEE;
        fees[1] = FEE;
        address[] memory committee = new address[](2);
        committee[0] = guardian;
        committee[1] = riskOfficer;
        CountersignVault.Mandate memory m = defaultMandate();
        m.tiersMask = 15; // A+B+C+D
        m.maxExposureQuote = 200e6;
        vm.prank(owner);
        v = CountersignVault(factory.createVault(agent, committee, 2, address(usdt), assets, fees, m));
        usdt.mint(address(v), 500e6); // NAV 500 USDT, all cash
    }

    // ------------------------------------------------------------- helpers

    function sigOf(CountersignVault.ExecutionPermit memory p, uint256 pk) internal view returns (bytes memory) {
        (uint8 vv, bytes32 r, bytes32 s) = vm.sign(pk, v.permitDigest(p));
        return abi.encodePacked(r, s, vv);
    }

    function both(CountersignVault.ExecutionPermit memory p) internal view returns (bytes[] memory a) {
        a = new bytes[](2);
        (uint256 lo, uint256 hi) = guardian < riskOfficer ? (guardianPk, riskOfficerPk) : (riskOfficerPk, guardianPk);
        a[0] = sigOf(p, lo);
        a[1] = sigOf(p, hi);
    }

    function targets(uint16 a, uint16 b) internal pure returns (uint16[] memory t) {
        t = new uint16[](2);
        t[0] = a;
        t[1] = b;
    }

    function allocP(address tokenIn, address tokenOut, uint256 amountIn)
        internal
        returns (bytes memory path, CountersignVault.ExecutionPermit memory p)
    {
        path = path1(tokenIn, tokenOut);
        uint256 q = router.quoteHop(tokenIn, tokenOut, FEE, amountIn);
        p = permit(path, D, amountIn, q * 9990 / 10_000, q, bytes32(0));
        p.expectedNetValue = -0.03e6; // an honest cost estimate: rebalancing costs fees
        p.policyHash = v.policyHash();
    }

    function allocBuy(address asset, uint256 amountIn) internal returns (uint256) {
        (bytes memory path, CountersignVault.ExecutionPermit memory p) = allocP(address(usdt), asset, amountIn);
        bytes[] memory s = both(p);
        vm.prank(agent);
        return v.execute(path, p, s);
    }

    function expectAllocBuyRevert(address asset, uint256 amountIn, bytes memory err) internal {
        (bytes memory path, CountersignVault.ExecutionPermit memory p) = allocP(address(usdt), asset, amountIn);
        bytes[] memory s = both(p);
        vm.prank(agent);
        if (err.length == 0) vm.expectRevert();
        else vm.expectRevert(err);
        v.execute(path, p, s);
    }

    function next() internal {
        vm.warp(vm.getBlockTimestamp() + 61); // past the entry cooldown
    }

    // ================================================================ tests

    function test_Allocate_RefusedUntilOwnerSignsTargets() public {
        expectAllocBuyRevert(address(whsk), 10e6, abi.encodeWithSelector(CountersignVault.TierNotAllowed.selector, D));
    }

    function test_Allocate_BuysTowardTargetWithoutAProfitClaim() public {
        vm.prank(owner);
        v.setTargets(targets(3000, 2000), 500); // WHSK 30% = 150 USDT, WETH 20% = 100 USDT
        uint256 out = allocBuy(address(whsk), 50e6); // expectedNetValue < 0 is fine for tier D
        assertGt(out, 0);
        next();
        allocBuy(address(whsk), 50e6);
        next();
        // value ~100 of 150: still underweight by more than the 5% band (floor 125) -> allowed
        allocBuy(address(whsk), 45e6);
        next();
        // value ~145 >= band floor 125: no longer underweight -> refused
        expectAllocBuyRevert(address(whsk), 5e6, bytes(""));
        (uint128 qty,) = v.positions(address(whsk));
        assertGt(qty, 0);
    }

    function test_Allocate_CannotOvershootTarget() public {
        vm.prank(owner);
        v.setTargets(targets(800, 0), 500); // WHSK 8% = 40 USDT
        expectAllocBuyRevert(address(whsk), 50e6, bytes("")); // 0 + 50 > 40 -> OvershootsTarget
        allocBuy(address(whsk), 35e6);
    }

    function test_Allocate_ZeroTargetMeansNeverBuy() public {
        vm.prank(owner);
        v.setTargets(targets(3000, 0), 500);
        expectAllocBuyRevert(address(weth), 10e6, bytes(""));
    }

    function test_Allocate_StillNeedsBothSignatures() public {
        vm.prank(owner);
        v.setTargets(targets(3000, 2000), 500);
        (bytes memory path, CountersignVault.ExecutionPermit memory p) = allocP(address(usdt), address(whsk), 10e6);
        bytes[] memory one_ = new bytes[](1);
        one_[0] = sigOf(p, guardianPk);
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(CountersignVault.NotEnoughSignatures.selector, 1, 2));
        v.execute(path, p, one_);
    }

    function test_Allocate_DisabledByMandateTierMask() public {
        vm.prank(owner);
        v.setTargets(targets(3000, 2000), 500);
        CountersignVault.Mandate memory m = v.mandate();
        m.tiersMask = 7; // owner turns allocation off
        vm.prank(owner);
        v.setMandate(m);
        expectAllocBuyRevert(address(whsk), 10e6, abi.encodeWithSelector(CountersignVault.TierNotAllowed.selector, D));
    }

    function test_Targets_OnlyOwnerSets_AgentCanOnlyLower() public {
        vm.prank(agent);
        vm.expectRevert(CountersignVault.NotOwner.selector);
        v.setTargets(targets(3000, 2000), 500);

        vm.prank(owner);
        v.setTargets(targets(3000, 2000), 500);

        vm.prank(agent);
        vm.expectRevert(CountersignVault.NotTighter.selector);
        v.tightenTargets(targets(3500, 2000)); // raising is refused

        vm.prank(attacker);
        vm.expectRevert(CountersignVault.NotAuthorized.selector);
        v.tightenTargets(targets(0, 0));

        vm.prank(agent);
        v.tightenTargets(targets(1000, 2000)); // "max 10% in HSK", applied by the agent
        uint16[] memory t = v.targets();
        assertEq(t[0], 1000);
        assertEq(t[1], 2000);
    }

    function test_Targets_BadParamsRefused() public {
        vm.startPrank(owner);
        vm.expectRevert(CountersignVault.InvalidParams.selector);
        v.setTargets(targets(6000, 5000), 500); // > 100%
        vm.expectRevert(CountersignVault.InvalidParams.selector);
        v.setTargets(targets(3000, 2000), 0); // no band
        vm.expectRevert(CountersignVault.InvalidParams.selector);
        v.setTargets(new uint16[](1), 500); // wrong length
        vm.stopPrank();
    }

    function test_Targets_ChangeInvalidatesOutstandingPermits() public {
        vm.prank(owner);
        v.setTargets(targets(3000, 2000), 500);
        (bytes memory path, CountersignVault.ExecutionPermit memory p) = allocP(address(usdt), address(whsk), 10e6);
        bytes[] memory s = both(p);
        vm.prank(agent);
        v.tightenTargets(targets(2500, 2000));
        vm.prank(agent);
        vm.expectRevert(CountersignVault.PolicyMismatch.selector);
        v.execute(path, p, s);
    }

    /// The chat-to-behaviour loop: owner says "max 10% in HSK", the agent lowers the target, and the
    /// next allocation trade is a SELL down to the new target, which the vault now allows.
    function test_Allocate_ChatLowersTarget_NextTradeSellsDown() public {
        vm.prank(owner);
        v.setTargets(targets(3000, 2000), 500);
        allocBuy(address(whsk), 50e6);
        next();
        allocBuy(address(whsk), 50e6); // WHSK ~100 of NAV ~500 (20%)
        next();

        // before the change, selling is refused: 20% is inside 30% +/- 5%
        (uint128 qty,) = v.positions(address(whsk));
        (bytes memory path, CountersignVault.ExecutionPermit memory p) = allocP(address(whsk), address(usdt), qty / 4);
        bytes[] memory s = both(p);
        vm.prank(agent);
        vm.expectRevert();
        v.execute(path, p, s);

        vm.prank(agent);
        v.tightenTargets(targets(1000, 2000)); // 10%: 20% is now overweight by more than 5%

        (path, p) = allocP(address(whsk), address(usdt), qty * 45 / 100); // ~45 out -> ~11% left
        s = both(p);
        vm.prank(agent);
        uint256 out = v.execute(path, p, s);
        assertGt(out, 0);

        // selling past the target is refused
        (uint128 left,) = v.positions(address(whsk));
        (path, p) = allocP(address(whsk), address(usdt), left);
        s = both(p);
        vm.prank(agent);
        vm.expectRevert();
        v.execute(path, p, s);
    }

    function test_Allocate_SellNeedsOverweight() public {
        vm.prank(owner);
        v.setTargets(targets(3000, 2000), 500);
        allocBuy(address(whsk), 50e6);
        next();
        (uint128 qty,) = v.positions(address(whsk));
        (bytes memory path, CountersignVault.ExecutionPermit memory p) = allocP(address(whsk), address(usdt), qty);
        bytes[] memory s = both(p);
        vm.prank(agent);
        vm.expectRevert(); // 10% is underweight vs 30%, not overweight
        v.execute(path, p, s);
    }

    function test_Allocate_RespectsTradeCapAndExposure() public {
        vm.prank(owner);
        v.setTargets(targets(9000, 0), 500);
        expectAllocBuyRevert(
            address(whsk), 60e6, abi.encodeWithSelector(CountersignVault.TradeTooLarge.selector, 60e6, 50e6)
        );
    }
}
