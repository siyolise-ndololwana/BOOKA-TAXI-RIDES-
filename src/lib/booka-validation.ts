export function validateRideSearch(from: string, to: string, travelDate: string): string | null {
  if (!from.trim() || !to.trim()) return "Enter both your pick-up and destination.";
  if (from.trim().toLowerCase() === to.trim().toLowerCase()) return "Pick-up and destination must be different.";
  if (!travelDate) return "Choose a travel date.";
  return null;
}

export function isValidPhoneNumber(phone: string): boolean {
  return /^\\+[1-9]\\d{7,14}$/.test(phone.trim());
}

export function isValidOtp(otp: string): boolean {
  return /^\\d{6}$/.test(otp.trim());
}

export function validateDriverApplication(input: {
  associationId: string;
  maskedId: string;
  consent: boolean;
}): string | null {
  if (!input.associationId.trim()) return "Choose an approved taxi association.";
  if (!input.maskedId.trim()) return "Enter your masked ID reference.";
  if (/^\\d{13}$/.test(input.maskedId.trim())) return "Do not enter your full 13-digit South African ID number. Use a masked reference instead.";
  if (input.maskedId.trim().length > 13) return "The masked ID reference must be 13 characters or fewer.";
  if (!input.consent) return "Consent is required before submitting your driver application.";
  return null;
}

export function isValidVehicleCapacity(value: string | number): boolean {
  const capacity = Number(value);
  return Number.isInteger(capacity) && capacity >= 1 && capacity <= 32;
}

export function validateTripInput(input: {
  vehicleId: string;
  routeId: string;
  departure: string;
  fare: string | number;
}, now = Date.now()): string | null {
  if (!input.vehicleId) return "Choose an active vehicle.";
  if (!input.routeId) return "Choose an approved route.";
  const departure = new Date(input.departure).getTime();
  if (!input.departure || !Number.isFinite(departure) || departure <= now) return "Choose a departure time in the future.";
  const fare = Number(input.fare);
  if (input.fare === "" || !Number.isFinite(fare) || fare < 0) return "Enter a valid fare per seat.";
  return null;
}

export function isReviewableBooking(
  bookingStatus: string,
  listingStatus: string | null | undefined,
  hasDriver: boolean,
  alreadyReviewed: boolean,
): boolean {
  return bookingStatus === "completed" && listingStatus === "completed" && hasDriver && !alreadyReviewed;
}

export function isReviewableApplicationStatus(status: string): boolean {
  return ["submitted", "pending", "needs_correction"].includes(status);
}
