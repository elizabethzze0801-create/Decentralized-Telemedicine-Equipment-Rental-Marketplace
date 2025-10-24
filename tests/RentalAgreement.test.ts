/** @format */

import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_EQUIPMENT_ID = 101;
const ERR_INVALID_RENTAL_DURATION = 102;
const ERR_INVALID_RENTAL_FEE = 103;
const ERR_INVALID_DEPOSIT = 104;
const ERR_RENTAL_NOT_FOUND = 105;
const ERR_RENTAL_EXPIRED = 106;
const ERR_INVALID_STATUS = 107;
const ERR_ALREADY_ACTIVE = 109;
const ERR_INVALID_TIMESTAMP = 110;
const ERR_NOT_VERIFIED = 112;

interface Rental {
  equipmentId: number;
  renter: string;
  owner: string;
  rentalFee: number;
  deposit: number;
  startTime: number;
  duration: number;
  status: string;
  escrowId: number;
  penaltyFee: number;
}

interface RentalUpdate {
  updatedStatus: string;
  updateTime: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class RentalAgreementMock {
  state: {
    nextRentalId: number;
    maxRentals: number;
    authorityContract: string | null;
    rentals: Map<number, Rental>;
    rentalByEquipment: Map<number, number>;
    rentalUpdates: Map<number, RentalUpdate>;
  } = {
    nextRentalId: 0,
    maxRentals: 10000,
    authorityContract: null,
    rentals: new Map(),
    rentalByEquipment: new Map(),
    rentalUpdates: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1RENTER";
  authorities: Set<string> = new Set(["ST1RENTER", "ST2OWNER"]);

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextRentalId: 0,
      maxRentals: 10000,
      authorityContract: null,
      rentals: new Map(),
      rentalByEquipment: new Map(),
      rentalUpdates: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1RENTER";
    this.authorities = new Set(["ST1RENTER", "ST2OWNER"]);
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78")
      return { ok: false, value: false };
    if (this.state.authorityContract !== null)
      return { ok: false, value: false };
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  createRental(
    equipmentId: number,
    renter: string,
    owner: string,
    rentalFee: number,
    deposit: number,
    duration: number,
    escrowId: number,
    penaltyFee: number
  ): Result<number> {
    if (this.state.nextRentalId >= this.state.maxRentals)
      return { ok: false, value: ERR_INVALID_RENTAL_DURATION };
    if (equipmentId <= 0) return { ok: false, value: ERR_INVALID_EQUIPMENT_ID };
    if (duration <= 0 || duration > 365)
      return { ok: false, value: ERR_INVALID_RENTAL_DURATION };
    if (rentalFee <= 0) return { ok: false, value: ERR_INVALID_RENTAL_FEE };
    if (deposit <= 0) return { ok: false, value: ERR_INVALID_DEPOSIT };
    if (!this.authorities.has(renter) || !this.authorities.has(owner))
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (this.state.rentalByEquipment.has(equipmentId))
      return { ok: false, value: ERR_ALREADY_ACTIVE };
    if (!this.state.authorityContract)
      return { ok: false, value: ERR_NOT_AUTHORIZED };

    const id = this.state.nextRentalId;
    const rental: Rental = {
      equipmentId,
      renter,
      owner,
      rentalFee,
      deposit,
      startTime: this.blockHeight,
      duration,
      status: "active",
      escrowId,
      penaltyFee,
    };
    this.state.rentals.set(id, rental);
    this.state.rentalByEquipment.set(equipmentId, id);
    this.state.nextRentalId++;
    return { ok: true, value: id };
  }

  updateRentalStatus(rentalId: number, newStatus: string): Result<boolean> {
    const rental = this.state.rentals.get(rentalId);
    if (!rental) return { ok: false, value: ERR_RENTAL_NOT_FOUND };
    if (rental.renter !== this.caller && rental.owner !== this.caller)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (!["active", "completed", "disputed"].includes(newStatus))
      return { ok: false, value: ERR_INVALID_STATUS };
    if (rental.status === "completed")
      return { ok: false, value: ERR_INVALID_STATUS };
    const updated: Rental = {
      ...rental,
      status: newStatus,
      startTime: rental.startTime,
    };
    this.state.rentals.set(rentalId, updated);
    this.state.rentalUpdates.set(rentalId, {
      updatedStatus: newStatus,
      updateTime: this.blockHeight,
      updater: this.caller,
    });
    if (newStatus === "completed")
      this.state.rentalByEquipment.delete(rental.equipmentId);
    return { ok: true, value: true };
  }

  endRental(rentalId: number): Result<boolean> {
    const rental = this.state.rentals.get(rentalId);
    if (!rental) return { ok: false, value: ERR_RENTAL_NOT_FOUND };
    if (rental.owner !== this.caller)
      return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (rental.status !== "active")
      return { ok: false, value: ERR_INVALID_STATUS };
    if (rental.startTime + rental.duration <= this.blockHeight)
      return { ok: false, value: ERR_RENTAL_EXPIRED };
    const updated: Rental = { ...rental, status: "completed" };
    this.state.rentals.set(rentalId, updated);
    this.state.rentalUpdates.set(rentalId, {
      updatedStatus: "completed",
      updateTime: this.blockHeight,
      updater: this.caller,
    });
    this.state.rentalByEquipment.delete(rental.equipmentId);
    return { ok: true, value: true };
  }

  getRental(id: number): Rental | null {
    return this.state.rentals.get(id) || null;
  }

  getRentalByEquipment(equipmentId: number): number | null {
    return this.state.rentalByEquipment.get(equipmentId) || null;
  }

  getRentalCount(): Result<number> {
    return { ok: true, value: this.state.nextRentalId };
  }
}

describe("RentalAgreement", () => {
  let contract: RentalAgreementMock;

  beforeEach(() => {
    contract = new RentalAgreementMock();
    contract.reset();
  });

  it("creates rental successfully", () => {
    contract.setAuthorityContract("ST3AUTH");
    const result = contract.createRental(
      1,
      "ST1RENTER",
      "ST2OWNER",
      100,
      50,
      30,
      1,
      10
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const rental = contract.getRental(0);
    expect(rental?.equipmentId).toBe(1);
    expect(rental?.renter).toBe("ST1RENTER");
    expect(rental?.owner).toBe("ST2OWNER");
    expect(rental?.rentalFee).toBe(100);
    expect(rental?.deposit).toBe(50);
    expect(rental?.duration).toBe(30);
    expect(rental?.status).toBe("active");
    expect(rental?.escrowId).toBe(1);
    expect(rental?.penaltyFee).toBe(10);
  });

  it("rejects duplicate equipment rental", () => {
    contract.setAuthorityContract("ST3AUTH");
    contract.createRental(1, "ST1RENTER", "ST2OWNER", 100, 50, 30, 1, 10);
    const result = contract.createRental(
      1,
      "ST1RENTER",
      "ST2OWNER",
      200,
      100,
      60,
      2,
      20
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_ACTIVE);
  });

  it("rejects unauthorized renter", () => {
    contract.setAuthorityContract("ST3AUTH");
    contract.authorities = new Set(["ST2OWNER"]);
    const result = contract.createRental(
      1,
      "ST1RENTER",
      "ST2OWNER",
      100,
      50,
      30,
      1,
      10
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects invalid equipment ID", () => {
    contract.setAuthorityContract("ST3AUTH");
    const result = contract.createRental(
      0,
      "ST1RENTER",
      "ST2OWNER",
      100,
      50,
      30,
      1,
      10
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_EQUIPMENT_ID);
  });

  it("updates rental status successfully", () => {
    contract.setAuthorityContract("ST3AUTH");
    contract.createRental(1, "ST1RENTER", "ST2OWNER", 100, 50, 30, 1, 10);
    const result = contract.updateRentalStatus(0, "disputed");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const rental = contract.getRental(0);
    expect(rental?.status).toBe("disputed");
    const update = contract.state.rentalUpdates.get(0);
    expect(update?.updatedStatus).toBe("disputed");
    expect(update?.updater).toBe("ST1RENTER");
  });

  it("rejects status update for non-existent rental", () => {
    contract.setAuthorityContract("ST3AUTH");
    const result = contract.updateRentalStatus(99, "disputed");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_RENTAL_NOT_FOUND);
  });

  it("ends rental successfully", () => {
    contract.setAuthorityContract("ST3AUTH");
    contract.createRental(1, "ST1RENTER", "ST2OWNER", 100, 50, 30, 1, 10);
    contract.caller = "ST2OWNER";
    const result = contract.endRental(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const rental = contract.getRental(0);
    expect(rental?.status).toBe("completed");
    expect(contract.getRentalByEquipment(1)).toBe(null);
  });

  it("rejects end rental for expired rental", () => {
    contract.setAuthorityContract("ST3AUTH");
    contract.createRental(1, "ST1RENTER", "ST2OWNER", 100, 50, 30, 1, 10);
    contract.caller = "ST2OWNER";
    contract.blockHeight = 31;
    const result = contract.endRental(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_RENTAL_EXPIRED);
  });


});
