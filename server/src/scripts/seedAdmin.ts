
import dotenv from "dotenv";
import mongoose from "mongoose";
import UserModel from "../modules/auth/infrastructure/database/models/UserModel";
import { PasswordService } from "../modules/auth/infrastructure/services/PasswordService";

dotenv.config();

async function seedAdmin() {
    const { MONGO_URL, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, HASH_SALT } = process.env;

    if (!MONGO_URL || !ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || !HASH_SALT) {
        throw new Error("Missing required environment variables for admin seeding.");
    }

    await mongoose.connect(MONGO_URL);

    try {
        const email = ADMIN_EMAIL.trim().toLowerCase();

        const existingAdmin = await UserModel.findOne({ email });

        if (existingAdmin) {
            if (!existingAdmin.role.includes("ADMIN")) {
                throw new Error("This email already belongs to a non-admin account. Refusing to modify it.");
            }

            console.log("Admin account already exists. No changes made.");
            return;
        }

        const passwordService = new PasswordService();
        const hashedPassword = await passwordService.hash(ADMIN_PASSWORD);

        await UserModel.create({
            name: ADMIN_NAME,
            email,
            password: hashedPassword,
            role: ["ADMIN"],
            status: "ACTIVE",
            isVerified: true
        });

        console.log(`Admin account created: ${email}`);
    } finally {
        await mongoose.disconnect();
    }
}

seedAdmin().catch((error) => {
    console.error("Admin seeding failed:", error);
    process.exitCode = 1;
});
