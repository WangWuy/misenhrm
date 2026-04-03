import { EmployeeShiftAssignment } from "../models/employee-shift-assignment.model";
import { EmployeeShiftAssignmentService } from "./employee-shift-assignment.service";

describe("EmployeeShiftAssignmentService", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("serializes an off assignment without requiring a work schedule", async () => {
    jest.spyOn(EmployeeShiftAssignment, "findOne").mockResolvedValue(null as any);
    jest.spyOn(EmployeeShiftAssignment, "create").mockResolvedValue({ id: 42 } as any);
    jest.spyOn(EmployeeShiftAssignment, "findByPk").mockResolvedValue({
      id: 42,
      date: "2026-04-03",
      assignedBy: 7,
      assignmentType: "off",
      workScheduleId: null,
      workSchedule: null,
      overrideStartTime: null,
      overrideEndTime: null,
      overrideLunchStart: null,
      overrideLunchEnd: null,
    } as any);

    const result = await EmployeeShiftAssignmentService.assign(10, {
      date: "2026-04-03",
      assignmentType: "off",
    }, 7);

    expect(EmployeeShiftAssignment.create).toHaveBeenCalledWith(expect.objectContaining({
      userId: 10,
      date: "2026-04-03",
      assignedBy: 7,
      assignmentType: "off",
      workScheduleId: null,
    }));
    expect(result).toMatchObject({
      assignmentType: "off",
      isDayOff: true,
      source: "off",
      workSchedule: null,
      effectiveStartTime: null,
      effectiveEndTime: null,
    });
  });

  it("resolves an off assignment as a dedicated day-off schedule", async () => {
    jest.spyOn(EmployeeShiftAssignment, "findOne").mockResolvedValue({
      assignmentType: "off",
      workSchedule: null,
    } as any);

    const result = await EmployeeShiftAssignmentService.getEffectiveScheduleForDate(10, "2026-04-03");

    expect(result).toMatchObject({
      assignmentType: "off",
      isDayOff: true,
      source: "off",
      workScheduleId: null,
      effectiveStartTime: null,
      effectiveEndTime: null,
    });
  });
});
