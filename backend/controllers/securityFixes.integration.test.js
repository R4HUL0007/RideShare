const { connectTestDB, clearTestDB, disconnectTestDB } = require("../test/dbHelper");

process.env.RAZORPAY_KEY_ID = "rzp_test_key_id";
process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret_value";
process.env.JWT_SECRET = "test_jwt_secret_at_least_16_chars";
process.env.REQUIRE_PHONE_VERIFICATION = "false";

const User = require("../models/User");
const Ride = require("../models/Ride");
const Vehicle = require("../models/Vehicle");
const Payment = require("../models/Payment");
const Dispute = require("../models/Dispute");
const PersonalRideRequest = require("../models/PersonalRideRequest");

const rideController = require("../controllers/rideController");
const paymentController = require("../controllers/paymentController");
const adminController = require("../controllers/adminController");
const authController = require("../controllers/authController");
const personalRideController = require("../controllers/personalRideController");
const chatController = require("../controllers/chatController");
const dataTools = require("../ai/tools/dataTools");

const mockRes = () => {
    const res = { statusCode: 200, body: null };
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (b) => { res.body = b; return res; };
    return res;
};
const appStub = { get: () => undefined };

let studentMale, studentFemale, facultyMale, adminUser;

beforeAll(async () => { await connectTestDB(); });
afterAll(async () => { await disconnectTestDB(); });

beforeEach(async () => {
    await clearTestDB();
    studentMale = await User.create({
        name: "Sam Student", username: "sam_m", email: "sam@paruluniversity.ac.in",
        password: "x", phoneNumber: "9000000001", role: "Student", gender: "Male",
        isVerified: true, isDriverVerified: true,
    });
    studentFemale = await User.create({
        name: "Sara Student", username: "sara_f", email: "sara@paruluniversity.ac.in",
        password: "x", phoneNumber: "9000000002", role: "Student", gender: "Female",
        isVerified: true, isDriverVerified: true,
    });
    facultyMale = await User.create({
        name: "Prof Frank", username: "prof_f", email: "frank@paruluniversity.ac.in",
        password: "x", phoneNumber: "9000000003", role: "Faculty", gender: "Male",
        isVerified: true, isDriverVerified: true,
    });
    adminUser = await User.create({
        name: "Super Admin", username: "superadmin", email: "admin@paruluniversity.ac.in",
        password: "x", phoneNumber: "9000000004", role: "Faculty", gender: "Male",
        isVerified: true, isAdmin: true, adminRole: "super_admin",
    });
});

describe("Admin dispute resolution & cash dispute guard", () => {
    it("releases a disputed online payment when admin resolves with outcome='released'", async () => {
        const ride = await Ride.create({
            user_id: studentMale._id, role: "Student", gender_preference: "Any",
            source: "Campus", destination: "Station", timing: new Date(),
            status: "Completed", seatsAvailable: 2, pricePerPerson: 100,
            passengers: [{ user_id: studentFemale._id, seats: 1, fareAmount: 100 }],
        });
        const payment = await Payment.create({
            user_id: studentFemale._id, driver_id: studentMale._id, ride_id: ride._id,
            seats: 1, order_id: "ord_disp_1", payment_id: "pay_disp_1",
            amount: 100, driverEarnings: 90, method: "online",
            status: "Successful", escrowStatus: "awaiting_completion",
            amountBreakdown: { fare: 100, platformFee: 10, tax: 0 },
        });

        // Passenger raises dispute → escrow freezes to "disputed".
        const res1 = mockRes();
        await paymentController.raiseDispute({
            user: { id: studentFemale._id.toString() },
            params: { id: payment._id.toString() },
            body: { reason: "overcharged", description: "Test dispute" },
            app: appStub,
        }, res1);
        expect(res1.statusCode).toBe(201);
        expect((await Payment.findById(payment._id)).escrowStatus).toBe("disputed");

        // Admin resolves in driver's favor → escrow MUST transition disputed → released.
        const dispute = await Dispute.findOne({ payment_id: payment._id });
        const res2 = mockRes();
        await adminController.resolveDispute({
            user: adminUser,
            params: { id: dispute._id.toString() },
            body: { outcome: "released", note: "GPS confirms ride completed normally" },
            app: appStub,
            ip: "127.0.0.1",
        }, res2);
        expect(res2.statusCode).toBe(200);

        const updatedPayment = await Payment.findById(payment._id);
        expect(updatedPayment.escrowStatus).toBe("released");
        expect(updatedPayment.releaseType).toBe("admin");
    });

    it("rejects raising an escrow dispute on a cash payment", async () => {
        const ride = await Ride.create({
            user_id: studentMale._id, role: "Student", gender_preference: "Any",
            source: "Campus", destination: "Mall", timing: new Date(),
            status: "Completed", seatsAvailable: 2, pricePerPerson: 50,
            passengers: [{ user_id: studentFemale._id, seats: 1, fareAmount: 50, paymentStatus: "paid", paymentMethod: "cash" }],
        });
        const cashPayment = await Payment.create({
            user_id: studentFemale._id, driver_id: studentMale._id, ride_id: ride._id,
            seats: 1, order_id: "cash_1", amount: 50, driverEarnings: 50,
            method: "cash", status: "Successful", escrowStatus: "none",
        });

        const res = mockRes();
        await paymentController.raiseDispute({
            user: { id: studentFemale._id.toString() },
            params: { id: cashPayment._id.toString() },
            body: { reason: "overcharged", description: "Cash dispute attempt" },
            app: appStub,
        }, res);
        expect(res.statusCode).toBe(400);
        expect((await Payment.findById(cashPayment._id)).escrowStatus).toBe("none");
    });
});

describe("Shared ride RBAC, OTP redaction, and state guards", () => {
    it("blocks a Student from booking a Faculty-only ride", async () => {
        const facultyRide = await Ride.create({
            user_id: facultyMale._id, role: "Faculty", gender_preference: "Any",
            source: "Campus", destination: "Airport", timing: new Date(Date.now() + 3600000),
            status: "Available", seatsAvailable: 2, pricePerPerson: 120,
        });

        const res = mockRes();
        await rideController.bookRide({
            user: { id: studentMale._id.toString(), name: studentMale.name, role: "Student", gender: "Male", phoneVerified: true },
            params: { rideId: facultyRide._id.toString() },
            body: { seats: 1 },
            app: appStub,
        }, res);
        expect(res.statusCode).toBe(403);
    });

    it("never leaks passengers.verificationCode in getUserRides or getMyBookings", async () => {
        const ride = await Ride.create({
            user_id: studentMale._id, role: "Student", gender_preference: "Any",
            source: "Campus", destination: "City", timing: new Date(Date.now() + 3600000),
            status: "Available", seatsAvailable: 2, pricePerPerson: 60,
            passengers: [{ user_id: studentFemale._id, seats: 1, verificationCode: "654321" }],
        });

        const resDriver = mockRes();
        await rideController.getUserRides({ user: { id: studentMale._id.toString() } }, resDriver);
        expect(resDriver.statusCode).toBe(200);
        expect(resDriver.body[0].passengers[0].verificationCode).toBeUndefined();

        const resPax = mockRes();
        await rideController.getMyBookings({ user: { id: studentFemale._id.toString() } }, resPax);
        expect(resPax.statusCode).toBe(200);
        expect(resPax.body[0].passengers[0].verificationCode).toBeUndefined();
    });

    it("blocks cancelling a Completed or in_progress ride", async () => {
        const completedRide = await Ride.create({
            user_id: studentMale._id, role: "Student", gender_preference: "Any",
            source: "A", destination: "B", timing: new Date(),
            status: "Completed", seatsAvailable: 1, pricePerPerson: 80,
            passengers: [{ user_id: studentFemale._id, seats: 1 }],
        });
        const res1 = mockRes();
        await rideController.deleteRide({
            user: { id: studentMale._id.toString() },
            params: { rideId: completedRide._id.toString() },
            app: appStub,
        }, res1);
        expect(res1.statusCode).toBe(400);
        expect((await Ride.findById(completedRide._id)).passengers).toHaveLength(1);

        const activeRide = await Ride.create({
            user_id: studentMale._id, role: "Student", gender_preference: "Any",
            source: "A", destination: "B", timing: new Date(),
            status: "Booked", seatsAvailable: 0, pricePerPerson: 80,
            tracking: { state: "in_progress" },
            passengers: [{ user_id: studentFemale._id, seats: 1 }],
        });
        const res2 = mockRes();
        await rideController.deleteRide({
            user: { id: studentMale._id.toString() },
            params: { rideId: activeRide._id.toString() },
            app: appStub,
        }, res2);
        expect(res2.statusCode).toBe(400);
    });
});

describe("Profile gender lock", () => {
    it("blocks changing gender in updateProfile while allowing unchanged gender", async () => {
        const resBlocked = mockRes();
        await authController.updateProfile({
            user: studentMale,
            body: { gender: "Female" },
        }, resBlocked);
        expect(resBlocked.statusCode).toBe(403);
        expect((await User.findById(studentMale._id)).gender).toBe("Male");

        const resSame = mockRes();
        await authController.updateProfile({
            user: studentMale,
            body: { name: "Sam Updated", gender: "Male" },
        }, resSame);
        expect(resSame.statusCode).toBe(200);
        expect((await User.findById(studentMale._id)).name).toBe("Sam Updated");
    });
});

describe("Personal rides: self-accept & payment replay protection", () => {
    it("blocks a driver from accepting their own personal ride request", async () => {
        await Vehicle.create({
            user_id: studentMale._id, make: "Honda", model: "City",
            vehicleType: "Car", licensePlate: "GJ06AB1234", drivingLicense: "DL0620201234567",
            totalSeats: 4, isVerified: true,
        });
        const pr = await PersonalRideRequest.create({
            passenger_id: studentMale._id, passengerName: studentMale.name,
            pickup: { address: "Gate 1", lat: 22.3, lng: 73.2 },
            destination: { address: "Station", lat: 22.31, lng: 73.18 },
            vehicleType: "Car", estimatedFare: 80, status: "SEARCHING",
        });

        const res = mockRes();
        await personalRideController.accept({
            user: studentMale,
            params: { id: pr._id.toString() },
            app: appStub,
        }, res);
        expect(res.statusCode).toBe(400);
        expect((await PersonalRideRequest.findById(pr._id)).status).toBe("SEARCHING");
    });

    it("blocks reusing the same razorpayPaymentId on a second personal ride", async () => {
        // Temporarily disable live Razorpay fetch so we test the replay check in isolation.
        const origKey = process.env.RAZORPAY_KEY_ID;
        process.env.RAZORPAY_KEY_ID = "";
        try {
            const pr1 = await PersonalRideRequest.create({
                passenger_id: studentFemale._id, driver_id: studentMale._id,
                pickup: { address: "A" }, destination: { address: "B" },
                vehicleType: "Car", finalFare: 100, driverEarnings: 90, commission: 10,
                status: "RIDE_COMPLETED",
            });
            const pr2 = await PersonalRideRequest.create({
                passenger_id: studentFemale._id, driver_id: studentMale._id,
                pickup: { address: "C" }, destination: { address: "D" },
                vehicleType: "Car", finalFare: 100, driverEarnings: 90, commission: 10,
                status: "RIDE_COMPLETED",
            });

            const res1 = mockRes();
            await personalRideController.confirmPayment({
                user: studentFemale,
                params: { id: pr1._id.toString() },
                body: { razorpayPaymentId: "pay_REPLAY_TEST_001" },
                app: appStub,
            }, res1);
            expect(res1.statusCode).toBe(200);

            const res2 = mockRes();
            await personalRideController.confirmPayment({
                user: studentFemale,
                params: { id: pr2._id.toString() },
                body: { razorpayPaymentId: "pay_REPLAY_TEST_001" },
                app: appStub,
            }, res2);
            expect(res2.statusCode).toBe(409);
            expect((await PersonalRideRequest.findById(pr2._id)).status).toBe("RIDE_COMPLETED");
        } finally {
            process.env.RAZORPAY_KEY_ID = origKey;
        }
    });
});

describe("AI searchRides & chat location moderation", () => {
    it("AI searchRides excludes Female-only and cross-role rides for a male Student", async () => {
        await Ride.create({
            user_id: studentFemale._id, role: "Student", gender_preference: "Female",
            source: "Campus", destination: "Vadodara", timing: new Date(Date.now() + 3600000),
            status: "Available", seatsAvailable: 2, pricePerPerson: 70,
        });
        await Ride.create({
            user_id: facultyMale._id, role: "Faculty", gender_preference: "Any",
            source: "Campus", destination: "Vadodara", timing: new Date(Date.now() + 3600000),
            status: "Available", seatsAvailable: 2, pricePerPerson: 70,
        });

        const result = await dataTools.searchRides({ destination: "Vadodara" }, { user: studentMale });
        expect(result.empty).toBe(true);
    });

    it("chat sendMessage redacts phone numbers inside location.address", async () => {
        const ride = await Ride.create({
            user_id: studentMale._id, role: "Student", gender_preference: "Any",
            source: "A", destination: "B", timing: new Date(),
            status: "Available", seatsAvailable: 1, pricePerPerson: 50,
            passengers: [{ user_id: studentFemale._id, seats: 1 }],
        });

        const res = mockRes();
        await chatController.sendMessage({
            user: { id: studentFemale._id.toString(), name: studentFemale.name },
            params: { rideId: ride._id.toString(), counterpartId: studentMale._id.toString() },
            body: { type: "location", location: { lat: 22.3, lng: 73.2, address: "Call me 9876543210 near gate" } },
            app: appStub,
        }, res);
        expect(res.statusCode).toBe(201);
        expect(res.body.contactRedacted).toBe(true);
        expect(res.body.text).not.toContain("9876543210");
        expect(res.body.location.address).not.toContain("9876543210");
    });
});
