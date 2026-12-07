import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const createInstitutionSchema = z.object({
  name: z.string().trim().min(2, "Institution name is too short").max(120),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().max(20).optional(),
  description: z.string().trim().max(500).optional(),
});

export const programSchema = z.object({
  departmentId: objectId.optional(),
  degree: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(160),
  termType: z.enum(["semester", "annual", "trimester"]).default("semester"),
  durationMonths: z.number().int().min(1).max(72),
  startDate: z.string().min(1),
  tutorIds: z.array(objectId).max(20).default([]),
});

export const semesterSchema = z.object({
  number: z.number().int().min(1).max(24),
  name: z.string().trim().max(80).optional(),
});

export const subjectSchema = z.object({
  semesterId: objectId,
  name: z.string().trim().min(1).max(160),
  code: z.string().trim().max(20).optional(),
  type: z.enum(["theory", "lab", "project"]).default("theory"),
  tutorId: objectId.optional(),
  departmentId: objectId.optional(),
});

export const tutorSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  password: z.string().min(10, "Password must be at least 10 characters").max(128).optional(),
  departmentId: objectId.optional(),
  employeeId: z.string().trim().max(40).optional(),
  faculty: z.string().trim().max(120).optional(),
});

export const studentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  password: z.string().min(10, "Password must be at least 10 characters").max(128).optional(),
  departmentId: objectId.optional(),
  degreeLevel: z.string().trim().max(60).optional(),
  semester: z.number().int().min(1).max(24).optional(),
});

export const unitSchema = z.object({
  subjectId: objectId,
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  order: z.number().int().min(0).max(999).optional(),
});

export const resourceSchema = z.object({
  unitId: objectId,
  title: z.string().trim().min(1).max(200),
  type: z.enum(["file", "url", "video", "audio", "text"]),
  url: z.string().trim().max(2000).optional(),
  content: z.string().max(100_000).optional(),
  fileName: z.string().trim().max(255).optional(),
  fileSize: z.number().int().min(0).optional(),
  mimeType: z.string().trim().max(100).optional(),
  duration: z.number().min(0).optional(),
  order: z.number().int().min(0).max(999).optional(),
});

export const enrollmentSchema = z.object({
  programId: objectId,
  studentId: objectId,
});

export const tutorCourseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
});

export const addTutorSourceSchema = z.object({
  url: z.string().trim().min(1).max(2000).optional(),
  type: z.enum(["youtube", "pdf", "docx", "txt"]).default("youtube"),
  manualTranscript: z.string().max(500_000).optional(),
});
