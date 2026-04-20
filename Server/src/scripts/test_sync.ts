import { EmployeeService } from "../services/employee.service";
import sequelize from "../config/database";

async function main() {
  await sequelize.authenticate();
  console.log("Database connected.");
  try {
    const result = await EmployeeService.syncYunatt();
    console.log("Sync result:", result);
  } catch (error) {
    console.error("Sync error:", error);
  } finally {
    process.exit(0);
  }
}

main();
