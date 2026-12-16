-- Wave 134 · hot-path indexes — every fees / attendance / gradebook query
-- was a sequential scan (verified with EXPLAIN on the seeded cluster):
-- dashboards, term billing, class registers, invoice renders, tabulation.
-- Compound order matches the observed where-clauses (schoolId first).

CREATE INDEX "Payment_schoolId_paidAt_idx" ON "Payment"("schoolId", "paidAt");
CREATE INDEX "Payment_invoiceId_idx" ON "Payment"("invoiceId");
CREATE INDEX "Payment_studentId_idx" ON "Payment"("studentId");

CREATE INDEX "Invoice_schoolId_termId_idx" ON "Invoice"("schoolId", "termId");
CREATE INDEX "Invoice_studentId_idx" ON "Invoice"("studentId");

CREATE INDEX "InvoiceItem_invoiceId_idx" ON "InvoiceItem"("invoiceId");

CREATE INDEX "AttendanceSession_schoolId_date_idx" ON "AttendanceSession"("schoolId", "date");
CREATE INDEX "AttendanceSession_classroomId_date_idx" ON "AttendanceSession"("classroomId", "date");

CREATE INDEX "AttendanceRecord_sessionId_idx" ON "AttendanceRecord"("sessionId");

CREATE INDEX "Mark_assessmentId_idx" ON "Mark"("assessmentId");
CREATE INDEX "Mark_studentId_idx" ON "Mark"("studentId");

CREATE INDEX "Enrollment_schoolId_classroomId_idx" ON "Enrollment"("schoolId", "classroomId");

