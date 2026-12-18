import { describe, expect, it } from "vitest";
import {
  isReviewableApplicationStatus,
  isReviewableBooking,
  isValidOtp,
  isValidPhoneNumber,
  isValidVehicleCapacity,
  validateDriverApplication,
  validateRideSearch,
  validateTripInput,
} from "@/lib/booka-validation";

describe("passenger ride search validation", () => {
  it("requires both locations", () => {
    expect(validateRideSearch("", "Makhanda", "2027-01-01")).toBe("Enter both your pick-up and destination.");
  });

  it("rejects identical pickup and destination regardless of case or whitespace", () => {
    expect(validateRideSearch(" Fort Beaufort ", "fort beaufort", "2027-01-01")).toBe("Pick-up and destination must be different.");
  });

  it("requires a travel date and accepts a valid route", () => {
    expect(validateRideSearch("Fort Beaufort", "Makhanda", "")).toBe("Choose a travel date.");
    expect(validateRideSearch("Fort Beaufort", "Makhanda", "2027-01-01")).toBeNull();
  });
});

describe("passenger phone verification", () => {
  it("accepts E.164 phone numbers", () => {
    expect(isValidPhoneNumber("+27821234567")).toBe(true);
  });

  it("rejects local-format, too-short and whitespace-only phone numbers", () => {
    expect(isValidPhoneNumber("0821234567")).toBe(false);
    expect(isValidPhoneNumber("+123")).toBe(false);
    expect(isValidPhoneNumber("   ")).toBe(false);
  });

  it("accepts only six-digit OTP values", () => {
    expect(isValidOtp("123456")).toBe(true);
    expect(isValidOtp("12345")).toBe(false);
    expect(isValidOtp("1234567")).toBe(false);
    expect(isValidOtp("12a456")).toBe(false);
  });
});

describe("driver application and vehicle validation", () => {
  const validApplication = { associationId: "association-1", maskedId: "********1234", consent: true };

  it("requires an association, masked ID reference and explicit consent", () => {
    expect(validateDriverApplication({ ...validApplication, associationId: "" })).toBe("Choose an approved taxi association.");
    expect(validateDriverApplication({ ...validApplication, maskedId: "" })).toBe("Enter your masked ID reference.");
    expect(validateDriverApplication({ ...validApplication, consent: false })).toBe("Consent is required before submitting your driver application.");
    expect(validateDriverApplication(validApplication)).toBeNull();
  });

  it("blocks entry of a full 13-digit South African ID number", () => {
    expect(validateDriverApplication({ ...validApplication, maskedId: "9001015009087" })).toBe("Do not enter your full 13-digit South African ID number. Use a masked reference instead.");
  });

  it("accepts only whole-number vehicle capacities from 1 through 32", () => {
    expect(isValidVehicleCapacity("15")).toBe(true);
    expect(isValidVehicleCapacity(1)).toBe(true);
    expect(isValidVehicleCapacity("0")).toBe(false);
    expect(isValidVehicleCapacity("33")).toBe(false);
    expect(isValidVehicleCapacity("4.5")).toBe(false);
    expect(isValidVehicleCapacity("")).toBe(false);
  });
});

describe("driver departure publishing", () => {
  const now = new Date("2027-01-01T08:00:00.000Z").getTime();
  const validTrip = { vehicleId: "vehicle-1", routeId: "route-1", departure: "2027-01-01T10:00", fare: "80" };

  it("requires an active vehicle and approved route selection", () => {
    expect(validateTripInput({ ...validTrip, vehicleId: "" }, now)).toBe("Choose an active vehicle.");
    expect(validateTripInput({ ...validTrip, routeId: "" }, now)).toBe("Choose an approved route.");
  });

  it("rejects invalid or past departures and invalid fares", () => {
    expect(validateTripInput({ ...validTrip, departure: "not-a-date" }, now)).toBe("Choose a departure time in the future.");
    expect(validateTripInput({ ...validTrip, departure: "2027-01-01T07:00" }, now)).toBe("Choose a departure time in the future.");
    expect(validateTripInput({ ...validTrip, fare: "-1" }, now)).toBe("Enter a valid fare per seat.");
    expect(validateTripInput({ ...validTrip, fare: "not-a-number" }, now)).toBe("Enter a valid fare per seat.");
  });

  it("accepts a future departure with a non-negative fare", () => {
    expect(validateTripInput(validTrip, now)).toBeNull();
    expect(validateTripInput({ ...validTrip, fare: "0" }, now)).toBeNull();
  });
});

describe("passenger trip reviews and association review queue", () => {
  it("only allows reviews for completed, driver-linked, not-yet-reviewed bookings", () => {
    expect(isReviewableBooking("completed", "completed", true, false)).toBe(true);
    expect(isReviewableBooking("requested", "completed", true, false)).toBe(false);
    expect(isReviewableBooking("completed", "scheduled", true, false)).toBe(false);
    expect(isReviewableBooking("completed", "completed", false, false)).toBe(false);
    expect(isReviewableBooking("completed", "completed", true, true)).toBe(false);
  });

  it("keeps only pending driver application states in the association review queue", () => {
    expect(isReviewableApplicationStatus("submitted")).toBe(true);
    expect(isReviewableApplicationStatus("pending")).toBe(true);
    expect(isReviewableApplicationStatus("needs_correction")).toBe(true);
    expect(isReviewableApplicationStatus("verified")).toBe(false);
    expect(isReviewableApplicationStatus("rejected")).toBe(false);
  });
});
