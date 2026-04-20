import '../config/env';
import sequelize, { connectDatabase } from '../config/database';
import { User, UserRole, UserStatus } from '../models/user.model';
import '../models';

const seedData = async () => {
    try {
        await connectDatabase();
        console.log("Dropping and syncing database schema...");
        await sequelize.sync({ force: true });
        console.log("Schema synced. All data cleared.");

        console.log("Seeding users...");
        
        await User.create({
            username: "admin",
            fullName: "Administrator",
            password: "Admin@123",
            passwordHash: "",
            role: UserRole.MANAGER,
            status: UserStatus.ACTIVE,
        });

        await User.create({
            username: "admin2",
            fullName: "Manager Two",
            password: "Admin@123",
            passwordHash: "",
            role: UserRole.MANAGER,
            status: UserStatus.ACTIVE,
        });

        await User.create({
            username: "huyhq",
            fullName: "Huỳnh Quang Huy",
            password: "Password@123",
            passwordHash: "",
            role: UserRole.EMPLOYEE,
            status: UserStatus.ACTIVE,
            faceId: 1
        });

        await User.create({
            username: "employee2",
            fullName: "Nhân viên 2",
            password: "Password@123",
            passwordHash: "",
            role: UserRole.EMPLOYEE,
            status: UserStatus.ACTIVE,
            faceId: 2
        });

        console.log("Seeding complete.");
        process.exit(0);
    } catch (e) {
        console.error("Error during seeding:", e);
        process.exit(1);
    }
};

seedData();
