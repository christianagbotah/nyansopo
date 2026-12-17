import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { attStats, leaveBalances } from "@/lib/staff-duty-core";
import { createPaymentRequest, checkPaymentRequest, publicPayUrl, paymentsProvider, availablePaymentProviders } from "@/lib/payment-requests";
import { nextOrderNo } from "@/lib/shop";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/password";
import { APPRAISAL_CRITERIA } from "@/lib/appraisal-core";

// ── GET /api/school/[id]/ops/portal?view=parent|student|staff
//    Self-service portal data — strictly scoped to the signed-in account:
//    parents see only their linked children, students only their own record,
//    staff only their own profile & payslips. ──
async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (user.schoolId !== schoolId && !(user.schoolIds ?? []).includes(schoolId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const view = new URL(req.url).searchParams.get("view") ?? "parent";
  const now = new Date();

  // ── shared: library catalogue for the "Request a book" dialog (iEduPro parity) ──
  const loadCatalogue = () => db.libraryBook.findMany({
    where: { schoolId },
    orderBy: { title: "asc" },
    take: 200,
    select: { id: true, title: true, author: true, category: true, available: true },
  });
  const mapBookRequest = (r: { id: string; book: { title: string }; startAt: Date; endAt: Date; status: string; handledAt: Date | null; handledByName: string | null; createdAt: Date }) => ({
    id: r.id, book: r.book.title, startAt: r.startAt, endAt: r.endAt, status: r.status,
    handledAt: r.handledAt, handledByName: r.handledByName, createdAt: r.createdAt,
    overdue: r.status === "ISSUED" && r.endAt < now, // issued and the requested return date has passed
  });

  // ─────────────────────────── PARENT ───────────────────────────
  if (view === "parent") {
    if (user.role !== "PARENT" || !user.linkedStudentIds.length) {
      return NextResponse.json({ error: "No children linked to this account" }, { status: 403 });
    }
    const year = await db.academicYear.findFirst({ where: { schoolId, isCurrent: true }, include: { terms: true } });
    const term = year?.terms.find((t) => t.isCurrent) ?? null;

    // wave 65 — homework for every linked child (the parent sees what was posted,
    // when it is due, and whether the learner has submitted / been graded).
    // Queried BEFORE the children loop — the loop maps these rows per learner.
    const homeworkRows = await db.homeworkSubmission.findMany({
      where: { studentId: { in: user.linkedStudentIds } },
      include: { homework: { include: { classroom: { select: { name: true } } } } },
      orderBy: { homework: { dueDate: "desc" } },
      take: 60,
    });
    const mapHw = (r: (typeof homeworkRows)[number]) => ({
      id: r.homework.id, title: r.homework.title, subject: r.homework.subjectName,
      classroom: r.homework.classroom.name, instructions: r.homework.instructions,
      dueDate: r.homework.dueDate, overdue: r.homework.dueDate < now, status: r.homework.status,
      maxScore: r.homework.maxScore, postedBy: r.homework.createdByName,
      myStatus: r.status, myNote: r.note, myScore: r.score, myFeedback: r.feedback,
    });

    // wave 84 — the people & events around each child: subject teachers (from
    // the timetable's staffed slots), the class's exam timetable, and the
    // family's discounts/scholarships. Classrooms are cached across children.
    const teacherCache = new Map<string, { subject: string; teachers: { name: string; phone: string | null }[] }[]>();
    const subjectTeachersFor = async (classroomId: string | null | undefined) => {
      if (!classroomId) return [];
      const hit = teacherCache.get(classroomId);
      if (hit) return hit;
      const slots = await db.timetableSlot.findMany({
        where: { classroomId, staffId: { not: null } },
        include: { subject: { select: { name: true } }, staff: { select: { id: true, fullName: true, phone: true } } },
        orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
      });
      const bySubject = new Map<string, Map<string, { name: string; phone: string | null }>>();
      for (const sl of slots) {
        const subj = sl.subject?.name ?? sl.subjectName;
        if (!subj || !sl.staff) continue;
        if (!bySubject.has(subj)) bySubject.set(subj, new Map());
        bySubject.get(subj)!.set(sl.staff.id, { name: sl.staff.fullName, phone: sl.staff.phone });
      }
      const arr = [...bySubject.entries()].map(([subject, ts]) => ({ subject, teachers: [...ts.values()] }));
      teacherCache.set(classroomId, arr);
      return arr;
    };
    const examCache = new Map<string, { id: string; examName: string; subject: string; date: string; startMinute: number; durationMin: number; venue: string | null }[]>();
    const examTimetableFor = async (classroomId: string | null | undefined) => {
      if (!classroomId) return [];
      const hit = examCache.get(classroomId);
      if (hit) return hit;
      const entries = await db.examTimetableEntry.findMany({ where: { classroomId }, orderBy: [{ date: "asc" }, { startMinute: "asc" }] });
      const arr = entries.map((e) => ({ id: e.id, examName: e.examName, subject: e.subjectName, date: e.date.toISOString(), startMinute: e.startMinute, durationMin: e.durationMin, venue: e.venue }));
      examCache.set(classroomId, arr);
      return arr;
    };
    // discounts & scholarships across the whole family — one query, filtered per child in the loop
    const discountRows = await db.discountApplication.findMany({
      where: { studentId: { in: user.linkedStudentIds } },
      include: {
        discount: { select: { name: true, type: true, value: true } },
        profile: { select: { name: true, method: true, value: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const mapDiscount = (d: (typeof discountRows)[number]) => {
      const src = d.discount ?? d.profile;
      const method = src ? ("method" in src ? src.method : src.type) : "PERCENT";
      return {
        id: d.id, name: src?.name ?? "Discount", method, value: src?.value ?? 0,
        status: d.status, reason: d.reason, appliedByName: d.appliedByName, approvedByName: d.approvedByName,
        validFrom: d.validFrom?.toISOString() ?? null, validTo: d.validTo?.toISOString() ?? null, createdAt: d.createdAt.toISOString(),
      };
    };

    const children: any[] = [];
    for (const sid of user.linkedStudentIds) {
      const s = await db.student.findUnique({
        where: { id: sid },
        include: {
          enrollments: { where: { status: "ACTIVE" }, take: 1, include: { classroom: { include: { classTeacher: true } } } },
          invoices: { where: { ...(year ? { term: { academicYearId: year.id } } : {}), schoolId }, include: { items: true, payments: true }, orderBy: { createdAt: "desc" } },
          attendanceRecords: { orderBy: { session: { date: "desc" } }, take: 40, include: { session: true } },
          reportCards: { orderBy: { createdAt: "desc" }, take: 3, include: { term: { include: { academicYear: true } }, results: true } },
          transportAssignments: { where: { active: true }, include: { route: true } },
          wallet: true,
          libraryLoans: { include: { book: true }, orderBy: { issuedAt: "desc" }, take: 60 },
          bookRequests: { include: { book: true }, orderBy: { createdAt: "desc" }, take: 30 },
        },
      });
      if (!s) continue;
      const classroomId = s.enrollments[0]?.classroom?.id ?? null;
      const [subjectTeachers, examTimetable] = await Promise.all([subjectTeachersFor(classroomId), examTimetableFor(classroomId)]);
      const att = s.attendanceRecords;
      const presentish = att.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
      const activeAssignment = s.transportAssignments[0] ?? null;
      const boardings = activeAssignment
        ? await db.transportBoarding.findMany({ where: { assignmentId: activeAssignment.id }, orderBy: { date: "desc" }, take: 6 })
        : [];
      children.push({
        id: s.id, name: `${s.firstName} ${s.lastName}`, otherNames: s.otherNames, nyansapoIndex: s.nyansapoIndex,
        gender: s.gender, status: s.status, guardianPhone: s.guardianPhone,
        classroom: s.enrollments[0]?.classroom?.name ?? null,
        classTeacher: s.enrollments[0]?.classroom?.classTeacher?.fullName ?? null,
        classTeacherPhone: s.enrollments[0]?.classroom?.classTeacher?.phone ?? null,
        subjectTeachers,
        examTimetable,
        invoices: (s.invoices ?? []).map((i) => ({
          id: i.id, invoiceNo: i.invoiceNo, status: i.status, dueDate: i.dueDate, createdAt: i.createdAt,
          total: i.totalCents, discount: i.discountCents, paid: i.paidCents,
          balance: i.totalCents - i.discountCents - i.paidCents,
          items: i.items.map((it) => ({ name: it.name, amount: it.amountCents })),
          term: i.termId === term?.id ? term.name : null,
        })),
        payments: (s.invoices ?? []).flatMap((i) => i.payments.map((p) => ({ receiptNo: p.receiptNo, amount: p.amountCents, method: p.method, paidAt: p.paidAt, invoiceNo: i.invoiceNo })))
          .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime()).slice(0, 12),
        attendance: {
          total: att.length, present: att.filter((r) => r.status === "PRESENT").length,
          late: att.filter((r) => r.status === "LATE").length, absent: att.filter((r) => r.status === "ABSENT").length,
          rate: att.length ? Math.round((presentish / att.length) * 100) : null,
          recent: att.slice(0, 10).map((r) => ({ date: r.session.date, status: r.status })),
        },
        reportCards: s.reportCards.map((rc) => ({
          id: rc.id, term: `${rc.term.name} · ${rc.term.academicYear.name}`, classroom: rc.classroomName,
          average: rc.average, position: rc.classPosition, classSize: rc.classSize, conduct: rc.conduct,
          interest: rc.interest, attendance: rc.attendance, teacherRemark: rc.teacherRemark, headRemark: rc.headRemark,
          promotion: rc.promotion, published: rc.published,
          results: rc.results.map((r) => ({ subject: r.subjectName, isCore: r.isCore, classScore: r.classScore, examScore: r.examScore, total: r.total, grade: r.grade, remark: r.remark, position: r.position })),
        })),
        transport: activeAssignment ? {
          route: activeAssignment.route.name, vehicleReg: activeAssignment.route.vehicleReg,
          driverName: activeAssignment.route.driverName, driverPhone: activeAssignment.route.driverPhone,
          pickupStop: activeAssignment.pickupStop, dropStop: activeAssignment.dropStop,
          farePerTerm: activeAssignment.fareOverrideCents ?? activeAssignment.route.farePerTermCents,
          farePerTrip: activeAssignment.route.farePerTripCents,
          recentBoardings: boardings.map((b) => ({ date: b.date, direction: b.direction, fare: b.fareCents, paid: b.paidCents })),
        } : null,
        wallet: s.wallet ? { prepaid: s.wallet.prepaidCents, transport: s.wallet.transportCents } : null,
        discounts: discountRows.filter((d) => d.studentId === s.id).map(mapDiscount),
        library: (s.libraryLoans ?? []).filter((l) => !l.returnedAt).map((l) => ({ book: l.book.title, dueAt: l.dueAt, overdue: l.dueAt < now })),
        libraryHistory: (s.libraryLoans ?? []).filter((l) => !!l.returnedAt).slice(0, 15).map((l) => ({ book: l.book.title, author: l.book.author, issuedAt: l.issuedAt, returnedAt: l.returnedAt, fine: l.fineCents })),
        bookRequests: (s.bookRequests ?? []).map(mapBookRequest),
        homework: homeworkRows.filter((r) => r.studentId === s.id).map(mapHw),
      });
    }

    const announcements = await db.announcement.findMany({
      where: { OR: [{ schoolId }, { schoolId: null, audience: "PARENTS" }] },
      orderBy: { postedAt: "desc" }, take: 6,
    });
    const messages = await db.smsMessage.findMany({
      where: { schoolId, studentId: { in: user.linkedStudentIds } },
      orderBy: { sentAt: "desc" }, take: 12,
    });
    // meal opt-in / opt-out: the school's meal services + this family's requests
    const mealServices = await db.dailyService.findMany({
      where: { schoolId, active: true, category: { in: ["MEAL", "DRINK"] } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, category: true, optInDaily: true, weekdays: true },
    });
    const mealRequests = await db.dailyMealException.findMany({
      where: { schoolId, studentId: { in: user.linkedStudentIds } },
      include: { student: { select: { firstName: true, lastName: true } }, service: { select: { name: true } } },
      orderBy: { createdAt: "desc" }, take: 20,
    });
    // wave 77 — school shop: the live catalog + this family's orders + recent
    // online payment requests (fees / wallet / shop) with their statuses
    const shopItems = await db.shopItem.findMany({
      where: { schoolId, active: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
    const shopOrders = await db.shopOrder.findMany({
      where: { parentId: user.id, schoolId },
      include: {
        items: true,
        student: { select: { id: true, firstName: true, lastName: true } },
        paymentRequests: { select: { id: true, clientReference: true, status: true, checkoutUrl: true }, orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" }, take: 40,
    });
    const paymentRequests = await db.paymentRequest.findMany({
      where: { schoolId, studentId: { in: user.linkedStudentIds } },
      orderBy: { createdAt: "desc" }, take: 15,
      select: {
        id: true, purpose: true, amountCents: true, status: true, method: true, channel: true, provider: true,
        clientReference: true, checkoutUrl: true, appliedNote: true, failureReason: true,
        createdAt: true, completedAt: true, shopOrderId: true, invoiceId: true, walletKind: true,
      },
    });
    const school = await db.school.findUnique({ where: { id: schoolId }, select: { name: true, motto: true, phone: true, town: true, region: true } });
    return NextResponse.json({
      role: "PARENT", school, year: year?.name ?? null, term: term?.name ?? null, children, announcements, messages,
      messagesNote: "Messages sent by the school about your children",
      libraryCatalogue: await loadCatalogue(),
      mealServices: mealServices.map((s) => ({ id: s.id, name: s.name, category: s.category, optInDaily: s.optInDaily, weekdays: s.weekdays })),
      mealRequests: mealRequests.map((r) => ({
        id: r.id, studentId: r.studentId, student: `${r.student.firstName} ${r.student.lastName}`,
        service: r.service.name, date: r.date, kind: r.kind, status: r.status,
        reason: r.reason, decidedByName: r.decidedByName, createdAt: r.createdAt,
      })),
      // wave 77 — shop & online payments
      paymentsMode: await paymentsProvider(),
      paymentsProviders: await availablePaymentProviders(),
      shopItems: shopItems.map((i) => ({
        id: i.id, name: i.name, category: i.category, price: i.priceCents, stock: i.stock,
      })),
      shopOrders: shopOrders.map((o) => ({
        id: o.id, orderNo: o.orderNo, status: o.status, total: o.totalCents,
        paymentMethod: o.paymentMethod, deliveryNote: o.deliveryNote, cancelReason: o.cancelReason,
        createdAt: o.createdAt, paidAt: o.paidAt, deliveredAt: o.deliveredAt,
        studentId: o.student.id, student: `${o.student.firstName} ${o.student.lastName}`,
        items: o.items.map((i) => ({ name: i.name, price: i.priceCents, qty: i.qty })),
        payRequest: o.paymentRequests?.[0] ?? null,
      })),
      paymentRequests: paymentRequests.map((r) => ({
        id: r.id, purpose: r.purpose, amount: r.amountCents, status: r.status, method: r.method,
        channel: r.channel, provider: r.provider, clientReference: r.clientReference, checkoutUrl: r.checkoutUrl,
        appliedNote: r.appliedNote, failureReason: r.failureReason,
        createdAt: r.createdAt, completedAt: r.completedAt,
        shopOrderId: r.shopOrderId, invoiceId: r.invoiceId, walletKind: r.walletKind,
      })),
    });
  }

  // ─────────────────────────── STUDENT ───────────────────────────
  if (view === "student") {
    if (user.role !== "STUDENT" || !user.studentId) {
      return NextResponse.json({ error: "This account is not linked to a learner record" }, { status: 403 });
    }
    const year = await db.academicYear.findFirst({ where: { schoolId, isCurrent: true }, include: { terms: true } });
    const term = year?.terms.find((t) => t.isCurrent) ?? null;
    const s = await db.student.findUnique({
      where: { id: user.studentId },
      include: {
        enrollments: { where: { status: "ACTIVE" }, take: 1, include: { classroom: { include: { classTeacher: true } } } },
        // iEduPro parity — the learner can page through their FULL attendance
        // history (attendance_report_view): 400 records ≈ 2+ school years.
        attendanceRecords: { orderBy: { session: { date: "desc" } }, take: 400, include: { session: true } },
        reportCards: { orderBy: { createdAt: "desc" }, take: 4, include: { term: { include: { academicYear: true } }, results: true } },
        marks: { include: { assessment: { include: { subject: true, term: true } } } },
        libraryLoans: { where: { returnedAt: null }, include: { book: true }, orderBy: { dueAt: "asc" } },
        bookRequests: { include: { book: true }, orderBy: { createdAt: "desc" }, take: 30 },
        wallet: true,
        invoices: { where: { schoolId }, include: { items: true, payments: true, term: true }, orderBy: { createdAt: "desc" } },
        transportAssignments: { where: { active: true }, include: { route: true } },
      },
    });
    if (!s) return NextResponse.json({ error: "Learner record not found" }, { status: 404 });
    const classroom = s.enrollments[0]?.classroom ?? null;
    const classroomId = classroom?.id ?? null;

    // ── iEduPro parity pack: subjects & their teachers (from the timetable),
    //    study material, the GES scheme-of-learning syllabus, the class's exam
    //    timetable, and the transport assignment — everything the legacy
    //    student sidebar exposed as separate pages. ──
    const [timetable, studyMaterials, syllabusTopics, examEntries, activeAssignment] = await Promise.all([
      classroomId
        ? db.timetableSlot.findMany({ where: { classroomId }, include: { subject: true, staff: true }, orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }] })
        : Promise.resolve([] as { dayOfWeek: number; startMinute: number; endMinute: number; subjectName: string; subject: { name: string; code: string; isCore: boolean } | null; staff: { id: string; fullName: string; title: string | null } | null }[]),
      classroomId
        ? db.studyMaterial.findMany({ where: { classroomId }, include: { subject: true, author: { select: { fullName: true } } }, orderBy: { createdAt: "desc" } })
        : Promise.resolve([]),
      classroomId && term
        ? db.syllabusTopic.findMany({ where: { classroomId, termId: term.id }, include: { subject: true }, orderBy: [{ subject: { name: "asc" } }, { weekNumber: "asc" }] })
        : Promise.resolve([]),
      classroomId
        ? db.examTimetableEntry.findMany({ where: { classroomId }, orderBy: [{ date: "asc" }, { startMinute: "asc" }] })
        : Promise.resolve([]),
      Promise.resolve(s.transportAssignments[0] ?? null),
    ]);
    const boardings = activeAssignment
      ? await db.transportBoarding.findMany({ where: { assignmentId: activeAssignment.id }, orderBy: { date: "desc" }, take: 10 })
      : [];

    // subjects + teachers derived from the staffed timetable slots (the class's
    // actual teaching plan), like the parent view's subjectTeachersFor
    const bySubject = new Map<string, { code: string | null; isCore: boolean; teachers: Map<string, string> }>();
    for (const sl of timetable) {
      const subj = sl.subject?.name ?? sl.subjectName;
      if (!subj) continue;
      if (!bySubject.has(subj)) bySubject.set(subj, { code: sl.subject?.code ?? null, isCore: sl.subject?.isCore ?? true, teachers: new Map() });
      if (sl.staff) bySubject.get(subj)!.teachers.set(sl.staff.id, sl.staff.fullName);
    }
    const subjects = [...bySubject.entries()].map(([name, v]) => ({ name, code: v.code, isCore: v.isCore, teachers: [...v.teachers.values()] }));
    const teacherSubjects = new Map<string, { name: string; title: string | null; subjects: string[] }>();
    if (classroom?.classTeacher) teacherSubjects.set(classroom.classTeacher.id, { name: classroom.classTeacher.fullName, title: "Class teacher", subjects: [] });
    for (const sl of timetable) {
      if (!sl.staff) continue;
      const subj = sl.subject?.name ?? sl.subjectName ?? "Class";
      if (!teacherSubjects.has(sl.staff.id)) teacherSubjects.set(sl.staff.id, { name: sl.staff.fullName, title: sl.staff.title, subjects: [] });
      if (!teacherSubjects.get(sl.staff.id)!.subjects.includes(subj)) teacherSubjects.get(sl.staff.id)!.subjects.push(subj);
    }

    // ── iEduPro student_dashboard.php parity: the school-wide "General
    //    Information" strip (active students, teachers, active parents,
    //    present today) + the event calendar (noticeboard events and every
    //    student/teacher birthday). ──
    const todayStart = new Date(); todayStart.setUTCHours(0, 0, 0, 0);
    const [activeStudents, teacherCount, activeParents, presentToday, studentBirthdays, staffBirthdays] = await Promise.all([
      db.enrollment.count({ where: { status: "ACTIVE", classroom: { schoolId } } }),
      db.staff.count({ where: { schoolId, category: "TEACHING" } }),
      db.user.count({ where: { schoolId, role: "PARENT", status: "ACTIVE" } }),
      db.attendanceRecord.count({ where: { status: { in: ["PRESENT", "LATE"] }, session: { schoolId, date: { gte: todayStart } } } }),
      db.student.findMany({ where: { dateOfBirth: { not: null }, enrollments: { some: { status: "ACTIVE", classroom: { schoolId } } } }, select: { firstName: true, lastName: true, dateOfBirth: true } }),
      db.staff.findMany({ where: { schoolId, birthday: { not: null } }, select: { fullName: true, birthday: true } }),
    ]);
    const mmdd = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

    const att = s.attendanceRecords;
    const presentish = att.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
    const balance = s.invoices.reduce((sum, i) => sum + i.totalCents - i.discountCents - i.paidCents, 0);

    const announcements = await db.announcement.findMany({ where: { schoolId }, orderBy: { postedAt: "desc" }, take: 30 });
    const school = await db.school.findUnique({ where: { id: schoolId }, select: { name: true, motto: true, town: true, region: true } });
    return NextResponse.json({
      role: "STUDENT", school, year: year?.name ?? null, term: term?.name ?? null,
      stats: { activeStudents, teachers: teacherCount, activeParents, presentToday },
      calendar: {
        notices: announcements.map((a) => ({ id: a.id, title: a.title, date: a.postedAt, priority: a.priority, body: a.body, postedByName: a.postedByName })),
        studentBirthdays: studentBirthdays.map((b) => ({ name: `${b.firstName} ${b.lastName}`, mmdd: mmdd(b.dateOfBirth!) })),
        teacherBirthdays: staffBirthdays.map((b) => ({ name: b.fullName, mmdd: mmdd(b.birthday!) })),
      },
      me: {
        id: s.id, name: `${s.firstName} ${s.lastName}`, nyansapoIndex: s.nyansapoIndex, gender: s.gender,
        classroom: classroom?.name ?? null, classroomId, classTeacher: classroom?.classTeacher?.fullName ?? null,
        attendance: {
          total: att.length, present: att.filter((r) => r.status === "PRESENT").length,
          late: att.filter((r) => r.status === "LATE").length, absent: att.filter((r) => r.status === "ABSENT").length,
          rate: att.length ? Math.round((presentish / att.length) * 100) : null,
          recent: att.slice(0, 10).map((r) => ({ date: r.session.date, status: r.status })),
          // full history for the monthly report grid (iEduPro attendance_report_view)
          records: att.map((r) => ({ date: r.session.date.toISOString().slice(0, 10), status: r.status })),
        },
        timetable: timetable.map((t) => ({
          day: t.dayOfWeek, start: t.startMinute, end: t.endMinute,
          subject: t.subject?.name ?? t.subjectName, teacher: t.staff?.fullName ?? null,
        })),
        subjects,
        teachers: [...teacherSubjects.values()],
        studyMaterials: studyMaterials.map((m) => ({
          id: m.id, title: m.title, subject: m.subject?.name ?? null, description: m.description,
          linkUrl: m.linkUrl, body: m.body, author: m.author.fullName, createdAt: m.createdAt,
        })),
        syllabus: syllabusTopics.map((t) => ({
          subject: t.subject.name, week: t.weekNumber, strand: t.strand, subStrand: t.subStrand,
          contentStandard: t.contentStandard, indicator: t.indicator, topic: t.topic, completed: t.completed,
        })),
        examTimetable: examEntries.map((e) => ({ id: e.id, examName: e.examName, subject: e.subjectName, date: e.date, startMinute: e.startMinute, durationMin: e.durationMin, venue: e.venue })),
        transport: activeAssignment ? {
          route: activeAssignment.route.name, vehicle: activeAssignment.route.vehicleReg,
          driver: activeAssignment.route.driverName, driverPhone: activeAssignment.route.driverPhone,
          pickupStop: activeAssignment.pickupStop, dropStop: activeAssignment.dropStop,
          farePerTrip: activeAssignment.fareOverrideCents ?? activeAssignment.route.farePerTripCents,
          boardings: boardings.map((b) => ({ date: b.date, direction: b.direction, fare: b.fareCents, paid: b.paidCents })),
        } : null,
        marks: s.marks.filter((m) => m.score !== null && term && m.assessment.termId === term.id).map((m) => ({
          subject: m.assessment.subject.name, assessment: m.assessment.title, type: m.assessment.type, score: m.score, max: m.assessment.maxScore,
        })),
        reportCards: s.reportCards.map((rc) => ({
          id: rc.id, term: `${rc.term.name} · ${rc.term.academicYear.name}`, classroom: rc.classroomName,
          average: rc.average, position: rc.classPosition, classSize: rc.classSize, conduct: rc.conduct,
          interest: rc.interest, attendance: rc.attendance, teacherRemark: rc.teacherRemark, headRemark: rc.headRemark,
          promotion: rc.promotion, published: rc.published,
          results: rc.results.map((r) => ({ subject: r.subjectName, isCore: r.isCore, total: r.total, grade: r.grade, remark: r.remark, position: r.position })),
        })),
        library: s.libraryLoans.map((l) => ({ book: l.book.title, dueAt: l.dueAt, overdue: l.dueAt < now })),
        bookRequests: s.bookRequests.map(mapBookRequest),
        wallet: s.wallet ? { prepaid: s.wallet.prepaidCents, transport: s.wallet.transportCents } : null,
        feesBalance: balance,
        invoices: s.invoices.map((i) => ({
          id: i.id, invoiceNo: i.invoiceNo, status: i.status, dueDate: i.dueDate, createdAt: i.createdAt,
          total: i.totalCents, discount: i.discountCents, discountReason: i.discountReason, paid: i.paidCents,
          balance: i.totalCents - i.discountCents - i.paidCents,
          term: i.termId === term?.id ? term.name : i.term?.name ?? null,
          items: i.items.map((it) => ({ name: it.name, amount: it.amountCents })),
          receipts: i.payments.filter((p) => !p.voided).map((p) => ({
            id: p.id, receiptNo: p.receiptNo, amount: p.amountCents, method: p.method,
            paidAt: p.paidAt, receivedByName: p.receivedByName, reference: p.reference,
          })),
        })),
        profile: {
          name: `${s.firstName} ${s.lastName}`, otherNames: s.otherNames, gender: s.gender,
          dateOfBirth: s.dateOfBirth, nyansapoIndex: s.nyansapoIndex, photoUrl: s.photoUrl ?? null,
          guardianName: s.guardianName, guardianPhone: s.guardianPhone, relationship: s.relationship,
          guardianEmail: s.guardianEmail ?? null, hometown: s.hometown ?? null,
          previousSchool: s.previousSchool ?? null, bloodGroup: s.bloodGroup ?? null,
          allergies: s.allergies ?? null, admissionDate: s.enrollments[0]?.admissionDate ?? s.createdAt,
        },
        homework: (
          await db.homeworkSubmission.findMany({
            where: { studentId: s.id },
            include: { homework: { include: { classroom: { select: { name: true } } } } },
            orderBy: { homework: { dueDate: "desc" } },
            take: 40,
          })
        ).map((r) => ({
          id: r.homework.id, title: r.homework.title, subject: r.homework.subjectName,
          classroom: r.homework.classroom.name, instructions: r.homework.instructions,
          dueDate: r.homework.dueDate, overdue: r.homework.dueDate < now, status: r.homework.status,
          maxScore: r.homework.maxScore, postedBy: r.homework.createdByName,
          myStatus: r.status, myNote: r.note, myScore: r.score, myFeedback: r.feedback,
        })),
      },
      announcements,
      libraryCatalogue: await loadCatalogue(),
      paymentsProviders: await availablePaymentProviders(),
    });
  }

  // ─────────────────────────── STAFF (self-service) ───────────────────────────
  if (view === "staff") {
    if (!user.staffId) return NextResponse.json({ error: "This account is not linked to a staff record" }, { status: 403 });
    const st = await db.staff.findUnique({
      where: { id: user.staffId },
      include: {
        payslips: { orderBy: { payrollRun: { period: "desc" } }, take: 12, include: { payrollRun: { select: { period: true, status: true, paidAt: true } } } },
        classrooms: true,
        timetableSlots: { include: { subject: true, classroom: true }, orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }] },
      },
    });
    if (!st || st.schoolId !== schoolId) return NextResponse.json({ error: "Staff record not found" }, { status: 404 });
    // wave 28 — the staff member's own attendance & duty record (read-only)
    const dutySince = new Date();
    dutySince.setUTCDate(dutySince.getUTCDate() - 30);
    const [myAttRows, myDutySlots, myLeaves] = await Promise.all([
      db.staffAttendance.findMany({ where: { staffId: st.id, date: { gte: dutySince } }, orderBy: { date: "desc" } }),
      db.dutyAssignment.findMany({ where: { staffId: st.id }, orderBy: { weekday: "asc" } }),
      db.leaveRequest.findMany({ where: { staffId: st.id } }),
    ]);
    const announcements = await db.announcement.findMany({ where: { schoolId }, orderBy: { postedAt: "desc" }, take: 6 });
    const school = await db.school.findUnique({ where: { id: schoolId }, select: { name: true, motto: true, town: true, region: true, phone: true } });
    // wave 140 — the staff member's own appraisal (latest period first).
    // Self-service: read the cycle, fill/save/submit the self-assessment,
    // acknowledge after the head's review. Ownership is enforced by
    // user.staffId — no appraisal.view permission needed.
    const myAppraisals = await db.staffAppraisal.findMany({
      where: { schoolId, staffId: st.id },
      orderBy: { periodLabel: "desc" },
    });
    const mask = (v?: string | null) => (v && v.length > 5 ? `${v.slice(0, 3)}${"•".repeat(v.length - 5)}${v.slice(-2)}` : v ? "••••" : null);
    return NextResponse.json({
      role: "STAFF", school, announcements,
      appraisal: myAppraisals.map((a) => ({
        id: a.id, periodLabel: a.periodLabel, status: a.status,
        selfScores: a.selfScores ? JSON.parse(a.selfScores) : null,
        selfAchievements: a.selfAchievements, selfChallenges: a.selfChallenges, selfGoals: a.selfGoals,
        headScores: a.headScores ? JSON.parse(a.headScores) : null, headComment: a.headComment,
        rating: a.rating, band: a.band,
        reviewedByName: a.reviewedByName,
        submittedAt: a.submittedAt?.toISOString() ?? null, reviewedAt: a.reviewedAt?.toISOString() ?? null,
        acknowledgedAt: a.acknowledgedAt?.toISOString() ?? null,
      })),
      staffduty: {
        recent: myAttRows.slice(0, 14).map((r) => ({
          date: r.date.toISOString().slice(0, 10), weekday: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][r.date.getUTCDay()],
          status: r.status, clockIn: r.clockIn?.toISOString() ?? null, clockOut: r.clockOut?.toISOString() ?? null, note: r.note,
        })),
        stats: attStats(myAttRows),
        duty: myDutySlots.map((d) => ({ weekday: d.weekday, duty: d.duty, note: d.note })),
        balances: leaveBalances(myLeaves.map((l) => ({ type: l.type, status: l.status, days: l.days }))),
      },
      me: {
        fullName: st.fullName, title: st.title, position: st.position, category: st.category,
        department: st.department, staffCode: st.staffCode, qualification: st.qualification,
        employmentType: st.employmentType, hiredAt: st.hiredAt, phone: st.phone, email: st.email,
        ssnitNumber: mask(st.ssnitNumber), accountNumber: mask(st.accountNumber), momoNumber: mask(st.momoNumber),
        smsNotify: st.smsNotify, // lesson-note SMS opt-out (self-service below)
        subjects: st.subjects?.split(",").map((x) => x.trim()).filter(Boolean) ?? [],
        classrooms: st.classrooms.map((c) => c.name),
        timetable: st.timetableSlots.map((t) => ({
          day: t.dayOfWeek, start: t.startMinute, end: t.endMinute,
          subject: t.subject?.name ?? t.subjectName, classroom: t.classroom.name,
        })),
        payslips: st.payslips.map((p) => ({
          id: p.id, period: p.payrollRun.period, runStatus: p.payrollRun.status, paidAt: p.paidAt ?? p.payrollRun.paidAt,
          reference: p.reference, status: p.status,
          base: p.baseSalaryCents, allowances: JSON.parse(p.allowancesJson), gross: p.grossCents,
          ssnit: p.ssnitEmployeeCents, paye: p.payeCents, otherDeductions: JSON.parse(p.otherDeductionsJson),
          deductions: p.totalDeductionsCents, net: p.netCents, workingDays: p.workingDays, daysPresent: p.daysPresent,
        })),
      },
    });
  }

  // ─────────────────────────── MESSAGES (wave 40 — parent/learner side) ───────────────────────────
  //    Two-way conversations with the school office over the same MessageThread
  //    / Message tables the staff inbox uses — the bursar or head replies from
  //    the staff Messages module, the parent replies from here. Recipients are
  //    CURATED (head/bursar/class teachers of their children) — a parent never
  //    browses the staff directory, and learners reach their class teacher +
  //    the head only.
  if (view === "messages") {
    if (user.role !== "PARENT" && user.role !== "STUDENT") {
      return NextResponse.json({ error: "Portal messaging is for parent and learner accounts" }, { status: 403 });
    }
    const contacts = await allowedMessagingContacts(schoolId, user);
    const threads = await db.messageThread.findMany({
      where: { schoolId, OR: [{ senderId: user.id }, { recipientId: user.id }] },
      orderBy: { lastMessageAt: "desc" },
      include: { sender: true, recipient: true, messages: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    const ids = threads.map((t) => t.id);
    const unread = ids.length
      ? await db.message.groupBy({ by: ["threadId"], where: { threadId: { in: ids }, senderId: { not: user.id }, readAt: null }, _count: { _all: true } })
      : [];
    const unreadByThread = new Map(unread.map((u) => [u.threadId, u._count._all]));
    const shape = (u: { id: string; fullName: string; role: string; title: string | null }) => ({ id: u.id, fullName: u.fullName, role: u.role, title: u.title });
    const threadItems = threads.map((t) => {
      const counterpart = t.senderId === user.id ? t.recipient : t.sender;
      const last = t.messages[0] ?? null;
      return {
        id: t.id, subject: t.subject, counterpart: shape(counterpart),
        lastMessage: last ? { body: last.body.length > 90 ? `${last.body.slice(0, 90)}…` : last.body, senderId: last.senderId, createdAt: last.createdAt } : null,
        lastMessageAt: t.lastMessageAt, unreadCount: unreadByThread.get(t.id) ?? 0,
      };
    });

    // ?thread=<id> — the conversation (participants only, else 404)
    const threadParam = new URL(req.url).searchParams.get("thread");
    let thread: { id: string; subject: string; counterpart: ReturnType<typeof shape>; messages: { id: string; senderId: string; mine: boolean; senderName: string; body: string; readAt: Date | null; createdAt: Date }[] } | null = null;
    if (threadParam) {
      const t = await db.messageThread.findUnique({
        where: { id: threadParam },
        include: { sender: true, recipient: true, messages: { orderBy: { createdAt: "asc" } } },
      });
      if (t && t.schoolId === schoolId && (t.senderId === user.id || t.recipientId === user.id)) {
        const counterpart = t.senderId === user.id ? t.recipient : t.sender;
        const nameById: Record<string, string> = { [t.senderId]: t.sender.fullName, [t.recipientId]: t.recipient.fullName };
        thread = {
          id: t.id, subject: t.subject, counterpart: shape(counterpart),
          messages: t.messages.map((m) => ({ id: m.id, senderId: m.senderId, mine: m.senderId === user.id, senderName: m.senderId === user.id ? "You" : nameById[m.senderId] ?? "School", body: m.body, readAt: m.readAt, createdAt: m.createdAt })),
        };
      } else {
        return NextResponse.json({ error: "Thread not found" }, { status: 404 });
      }
    }

    return NextResponse.json({
      me: { id: user.id, fullName: user.fullName },
      contacts,
      threads: threadItems,
      unreadTotal: threadItems.reduce((n, t) => n + t.unreadCount, 0),
      ...(thread ? { thread } : {}),
    });
  }

  return NextResponse.json({ error: "Unknown view" }, { status: 400 });
}
export const GET = tenantRoute(GET_impl);

/** The staff a parent/learner may message (wave 40): the head (SCHOOL_ADMIN
 *  with messages.use), the bursar (ACCOUNTANT), and — for parents — the class
 *  teachers of their linked children; for learners, their own class teacher.
 *  Curated on purpose: no staff-directory browsing from the portal. */
async function allowedMessagingContacts(schoolId: string, user: { role: string; linkedStudentIds: string[]; studentId: string | null }) {
  const staffUsers = await db.user.findMany({
    where: { schoolId, status: "ACTIVE", role: { in: ["SCHOOL_ADMIN", "ACCOUNTANT", "TEACHER"] } },
    select: { id: true, fullName: true, role: true, title: true, staffId: true },
  });
  const office = staffUsers.filter((u) => u.role !== "TEACHER"); // head + bursar — messaging staff
  // class-teacher picks: classrooms of the account's children (or own classroom)
  const learnerIds = user.role === "STUDENT" && user.studentId ? [user.studentId] : user.role === "PARENT" ? user.linkedStudentIds : [];
  const teacherIds: string[] = [];
  if (learnerIds.length) {
    const classrooms = await db.classroom.findMany({
      where: { schoolId, enrollments: { some: { studentId: { in: learnerIds }, status: "ACTIVE" } } },
      select: { classTeacherId: true },
    });
    const ctIds = [...new Set(classrooms.map((c) => c.classTeacherId).filter((x): x is string => !!x))];
    const teacherUsers = staffUsers.filter((u) => u.role === "TEACHER" && u.staffId && ctIds.includes(u.staffId));
    teacherIds.push(...teacherUsers.map((u) => u.id));
  }
  return staffUsers
    .filter((u) => office.some((o) => o.id === u.id) || teacherIds.includes(u.id))
    .map((u) => ({ id: u.id, fullName: u.fullName, role: u.role, title: u.title }));
}

// ── POST /api/school/[id]/ops/portal — self-service actions (book requests) ──
//    Learners and parents request library books for the learner's own record:
//    a student may only request for themself, a parent only for their linked
//    children. The librarian then accepts/rejects from the library module. ──
async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const user = await getUser(req);
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (user.schoolId !== schoolId && !(user.schoolIds ?? []).includes(schoolId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));

  // ── wave 71 — confidential self-referral to the G&C unit: the learner (or a
  //    parent on their behalf) asks for a private chat. Lands as a SELF-source
  //    case on the counsellor's board — confidential by construction, visible
  //    only to the assigned counsellor, the opener and counsel managers. ──
  if (body.action === "counsel.self-refer") {
    if (user.role !== "STUDENT" && user.role !== "PARENT") {
      return NextResponse.json({ error: "Only learner and parent accounts can send counselling notes here" }, { status: 403 });
    }
    const allowedStudentIds = user.role === "STUDENT" && user.studentId ? [user.studentId] : user.role === "PARENT" ? user.linkedStudentIds : [];
    const { studentId, topic, message } = body;
    if (!studentId || !allowedStudentIds.includes(studentId)) {
      return NextResponse.json({ error: "You can only send a note for yourself or your own child" }, { status: 403 });
    }
    const raw = typeof message === "string" ? message.trim() : "";
    if (!raw) return NextResponse.json({ error: "Write a short note for the counsellor" }, { status: 400 });
    const student = await db.student.findUnique({ where: { id: studentId }, select: { id: true, firstName: true, lastName: true, enrollments: { where: { status: "ACTIVE" }, take: 1, select: { classroom: { select: { schoolId: true } } } } } });
    if (!student || !student.enrollments.length || student.enrollments[0].classroom.schoolId !== schoolId) {
      return NextResponse.json({ error: "Learner not found at this school" }, { status: 404 });
    }
    const year = new Date().getFullYear();
    const count = await db.counselCase.count({ where: { schoolId, caseNo: { startsWith: `GC-${year}-` } } });
    // assign to a staff member with counsel.manage, else leave for the head
    const school = await db.school.findUnique({ where: { id: schoolId }, select: { name: true } });
    const created = await db.counselCase.create({
      data: {
        schoolId,
        studentId,
        caseNo: `GC-${year}-${String(count + 1).padStart(3, "0")}`,
        category: ["ACADEMIC", "PEER", "FAMILY", "HEALTH", "FINANCIAL", "OTHER"].includes(topic) ? topic : "OTHER",
        severity: "MEDIUM",
        status: "OPEN",
        source: "SELF",
        title: `Self-referral: wants to talk to the counsellor`,
        summary: raw.slice(0, 2000),
        confidential: true,
        openedByStaffId: null,
        openedByName: `${student.firstName} ${student.lastName} (self-referral)`,
      },
    });
    return NextResponse.json({ ok: true, caseNo: created.caseNo, school: school?.name ?? "School" });
  }

  // ── wave 88 — the parent's weekly AI digest: "This week, explained".
  //    The verified numbers for the child's last 7 days (attendance,
  //    homework, fees, results, library) are narrated by the AI in a warm
  //    Ghanaian-parent tone with 2–3 conversation prompts for the home.
  //    Grounded like every Nyansapo AI surface: the model may only use the
  //    figures it is handed, and a deterministic fallback composes from the
  //    same numbers when the AI service is down — the button never dead-ends. ──
  if (body.action === "digest.get") {
    if (user.role !== "PARENT") {
      return NextResponse.json({ error: "Only parent accounts can read the weekly digest" }, { status: 403 });
    }
    const { studentId } = body;
    if (!studentId || !user.linkedStudentIds.includes(studentId)) {
      return NextResponse.json({ error: "You can only read the digest for your own child" }, { status: 403 });
    }
    const rl = rateLimit(`digest:${user.id}`, 6, 60_000);
    if (!rl.ok) return NextResponse.json({ error: `One moment — try again in ${rl.retryAfterS}s` }, { status: 429 });

    const school = await db.school.findUnique({ where: { id: schoolId }, select: { name: true } });
    const year = await db.academicYear.findFirst({ where: { schoolId, isCurrent: true }, include: { terms: true } });
    const term = year?.terms.find((t) => t.isCurrent) ?? null;
    const weekAgo = new Date(Date.now() - 7 * 864e5);
    const weekAhead = new Date(Date.now() + 7 * 864e5);

    const student = await db.student.findUnique({
      where: { id: studentId },
      include: {
        enrollments: { where: { status: "ACTIVE" }, take: 1, include: { classroom: { select: { name: true } } } },
        attendanceRecords: { where: { session: { date: { gte: weekAgo } } }, include: { session: true } },
        invoices: term ? { where: { schoolId, termId: term.id }, include: { payments: true } } : { where: { schoolId }, include: { payments: true } },
        reportCards: { where: { published: true }, orderBy: { createdAt: "desc" }, take: 3 },
        libraryLoans: { where: { returnedAt: null }, include: { book: { select: { title: true } } } },
      },
    });
    if (!student) return NextResponse.json({ error: "Child not found" }, { status: 404 });

    const hwRows = await db.homeworkSubmission.findMany({
      where: { studentId, homework: { dueDate: { gte: weekAgo } } },
      include: { homework: { select: { title: true, subjectName: true, dueDate: true, maxScore: true } } },
      orderBy: { homework: { dueDate: "asc" } },
    });

    // ── verified numbers for the week (the ONLY facts the AI may use) ──
    const att = student.attendanceRecords;
    const countAtt = (s: string) => att.filter((r) => r.status === s).length;
    const presentish = countAtt("PRESENT") + countAtt("LATE");
    const attRate = att.length ? Math.round((presentish / att.length) * 100) : null;
    const hwDueSoon = hwRows.filter((r) => r.homework.dueDate >= new Date() && r.homework.dueDate <= weekAhead && (r.status === "PENDING")).length;
    const hwDone = hwRows.filter((r) => ["SUBMITTED", "GRADED", "EXCUSED"].includes(r.status)).length;
    const hwLate = hwRows.filter((r) => r.status === "LATE").length;
    const gradedThisWeek = hwRows.filter((r) => r.status === "GRADED" && r.score !== null);
    const hwAvg = gradedThisWeek.length ? Math.round(gradedThisWeek.reduce((s, r) => s + (r.score ?? 0), 0) / gradedThisWeek.length) : null;
    const hwSubjects = [...new Set(gradedThisWeek.map((r) => r.homework.subjectName))].slice(0, 3);
    const weekPayments = (student.invoices ?? []).flatMap((i) => i.payments).filter((p) => p.paidAt >= weekAgo);
    const paidThisWeek = weekPayments.reduce((s, p) => s + p.amountCents, 0);
    const termBilled = (student.invoices ?? []).reduce((s, i) => s + i.totalCents - i.discountCents, 0);
    const termPaid = (student.invoices ?? []).reduce((s, i) => s + i.paidCents, 0);
    const balance = termBilled - termPaid;
    const freshCard = student.reportCards.find((rc) => rc.createdAt >= weekAgo) ?? null;
    const overdueBooks = student.libraryLoans.filter((l) => l.dueAt < new Date());

    const payload = {
      child: `${student.firstName} ${student.lastName}`,
      classroom: student.enrollments[0]?.classroom?.name ?? null,
      school: school?.name ?? "the school", term: term?.name ?? "the term",
      week: {
        attendance: att.length ? { days: att.length, present: countAtt("PRESENT"), late: countAtt("LATE"), absent: countAtt("ABSENT"), sick: countAtt("SICK") + countAtt("SICK_HOME") + countAtt("SICK_CLINIC"), ratePct: attRate } : "no register this week",
        homework: { dueThisWeek: hwRows.length, done: hwDone, late: hwLate, dueSoon: hwDueSoon, averageScore: hwAvg === null ? "none graded yet" : hwAvg, gradedSubjects: hwSubjects },
        fees: { paidThisWeekGHS: +(paidThisWeek / 100).toFixed(2), termBalanceGHS: +(balance / 100).toFixed(2), balanceStatus: balance <= 0 ? "fees settled" : "balance outstanding" },
        results: freshCard ? { published: true, term: freshCard.termId === term?.id ? term.name : "a term", average: freshCard.average, position: freshCard.classPosition, classSize: freshCard.classSize } : "no new report card this week",
        library: { overdueBooks: overdueBooks.length, titles: overdueBooks.slice(0, 2).map((l) => l.book.title) },
      },
    };

    const fmtGHS = (cents: number) => `GHS ${(cents / 100).toFixed(2)}`;
    const fallbackDigest = (() => {
      const first = student.firstName;
      const bits: string[] = [];
      bits.push(att.length
        ? attRate !== null && attRate >= 90
          ? `${first} attended ${presentish} of ${att.length} school days this week (${attRate}%) — a strong week.`
          : `${first} attended ${presentish} of ${att.length} school days this week (${attRate !== null ? attRate : 0}%).`
        : `No attendance register was taken for ${first} this week.`);
      if (hwRows.length) bits.push(`${hwDone} of ${hwRows.length} homework item${hwRows.length > 1 ? "s" : ""} due were done${hwAvg !== null ? `, averaging ${hwAvg}% on the graded work` : ""}${hwDueSoon ? `; ${hwDueSoon} more due in the coming days` : ""}.`);
      if (paidThisWeek > 0) bits.push(`Thank you — ${fmtGHS(paidThisWeek)} was received this week${balance > 0 ? `, leaving a term balance of ${fmtGHS(balance)}` : "; fees are fully settled"}.`);
      else if (balance > 0) bits.push(`The term fee balance stands at ${fmtGHS(balance)} — the office is happy to arrange instalments.`);
      else if (termBilled > 0) bits.push(`Fees are fully settled — thank you.`);
      if (overdueBooks.length) bits.push(`${overdueBooks.length} library book${overdueBooks.length > 1 ? "s are" : " is"} overdue ("${overdueBooks[0].book.title}"${overdueBooks.length > 1 ? " and others" : ""}).`);
      return bits.join(" ");
    })();
    const fallbackPrompts = [
      hwLate > 0 ? `Ask ${student.firstName} what made the late homework hard — often it is one topic.` : `Praise ${student.firstName} for the homework completed this week.`,
      balance > 0 ? `Plan a small instalment towards the ${fmtGHS(balance)} balance.` : `Celebrate the settled fees with ${student.firstName}.`,
    ].filter(Boolean);

    try {
      const { default: ZAI } = await import("z-ai-web-dev-sdk");
      const client = await ZAI.create();
      const completion = await client.chat.completions.create({
        messages: [
          { role: "system", content: `You are Nyansapo's family digest writer for a Ghanaian basic school (GES context, currency GHS). You are given VERIFIED numbers for one child's last 7 days. Reply with STRICT JSON only — no prose outside JSON: {"digest": "<=90 words, warm encouraging tone for the parent, second person, name the child, celebrate good news first, mention every notable number, never invent or estimate numbers, no advice that contradicts the data", "prompts": ["two or three short conversation starters for the home, <=18 words each, actionable and specific to this child's week"]}. Address the parent as "you". Never mention fees in a shaming way.` },
          { role: "user", content: JSON.stringify(payload) },
        ],
        thinking: { type: "disabled" },
      });
      const raw = completion.choices[0]?.message?.content ?? "";
      const parsed = (() => { try { const m = raw.match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null; } catch { return null; } })();
      const digest = typeof parsed?.digest === "string" && parsed.digest.trim().length > 20 ? parsed.digest.trim() : fallbackDigest;
      const prompts = Array.isArray(parsed?.prompts) ? parsed.prompts.filter((p: unknown) => typeof p === "string" && p.trim()).slice(0, 3) : [];
      return NextResponse.json({ digest, prompts: prompts.length ? prompts : fallbackPrompts, source: parsed ? "ai" : "fallback" });
    } catch {
      return NextResponse.json({ digest: fallbackDigest, prompts: fallbackPrompts, source: "fallback" });
    }
  }

  if (body.action === "book-request.create") {
    const { bookId, studentId, startAt, endAt } = body;
    // scoping: the requesting user may only request for their own learner record / their child
    const allowedStudentIds = user.role === "STUDENT" && user.studentId
      ? [user.studentId]
      : user.role === "PARENT"
        ? user.linkedStudentIds
        : [];
    if (!studentId || !allowedStudentIds.includes(studentId)) {
      return NextResponse.json({ error: "You can only request books for yourself or your own children" }, { status: 403 });
    }
    const book = await db.libraryBook.findUnique({ where: { id: bookId } });
    if (!book || book.schoolId !== schoolId) return NextResponse.json({ error: "Book not found" }, { status: 404 });
    if (book.available < 1) {
      return NextResponse.json({ error: `No copies of "${book.title}" are on the shelf right now — pick another title or check back soon.` }, { status: 409 });
    }
    const start = new Date(startAt);
    const end = new Date(endAt);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return NextResponse.json({ error: "Pick both an issue date and a return date" }, { status: 400 });
    if (end <= start) return NextResponse.json({ error: "The return date must be after the issue date" }, { status: 400 });
    const duplicate = await db.bookRequest.findFirst({ where: { bookId, studentId, status: "PENDING" } });
    if (duplicate) return NextResponse.json({ error: `There is already a pending request for "${book.title}" — wait for the librarian's decision.` }, { status: 409 });
    const request = await db.bookRequest.create({ data: { schoolId, bookId, studentId, startAt: start, endAt: end } });
    return NextResponse.json({ request: { id: request.id, status: request.status } });
  }

  // ── wave 65 — homework self-submit from the learner/parent portal: the
  //    learner (or their parent) confirms the homework is done, with an
  //    optional note for the teacher. Late auto-flags against the due date. ──
  if (body.action === "homework.self-submit") {
    if (user.role !== "PARENT" && user.role !== "STUDENT") {
      return NextResponse.json({ error: "Only learner and parent accounts submit homework here" }, { status: 403 });
    }
    const allowedStudentIds = user.role === "STUDENT" && user.studentId ? [user.studentId] : user.role === "PARENT" ? user.linkedStudentIds : [];
    const { homeworkId, studentId, note } = body;
    if (!homeworkId || !studentId || !allowedStudentIds.includes(studentId)) {
      return NextResponse.json({ error: "You can only submit homework for yourself or your own children" }, { status: 403 });
    }
    const hw = await db.homework.findUnique({ where: { id: homeworkId } });
    if (!hw || hw.schoolId !== schoolId) return NextResponse.json({ error: "Assignment not found" }, { status: 404 });
    if (hw.status === "CLOSED") return NextResponse.json({ error: "This assignment is closed — talk to your teacher." }, { status: 409 });
    const sub = await db.homeworkSubmission.findUnique({ where: { homeworkId_studentId: { homeworkId, studentId } } });
    if (!sub) return NextResponse.json({ error: "No submission slot for this learner on this assignment" }, { status: 404 });
    if (sub.status === "GRADED") return NextResponse.json({ error: "Already graded — no further submission needed." }, { status: 409 });
    const late = new Date() > hw.dueDate;
    const updated = await db.homeworkSubmission.update({
      where: { id: sub.id },
      data: {
        status: late ? "LATE" : "SUBMITTED",
        submittedAt: new Date(),
        note: typeof note === "string" && note.trim() ? note.trim().slice(0, 500) : null,
      },
    });
    return NextResponse.json({ status: updated.status, submittedAt: updated.submittedAt });
  }

  // ── meal opt-in / opt-out request from the parent portal (dining parity):
  //    a parent asks for their child to skip a meal (e.g. lunch) or join the
  //    optional breakfast on a given day — the school approves or declines. ──
  if (body.action === "meal-request.create") {
    if (user.role !== "PARENT") return NextResponse.json({ error: "Only parent accounts can raise meal requests" }, { status: 403 });
    const { studentId, serviceId, date, kind, reason } = body;
    if (!user.linkedStudentIds.includes(studentId)) {
      return NextResponse.json({ error: "You can only request meal changes for your own children" }, { status: 403 });
    }
    if (!serviceId || !date || !"OPT_OUT OPT_IN".includes(kind ?? "")) {
      return NextResponse.json({ error: "Choose the meal, the day and the request type" }, { status: 400 });
    }
    const svc = await db.dailyService.findUnique({ where: { id: serviceId } });
    if (!svc || svc.schoolId !== schoolId || !svc.active) return NextResponse.json({ error: "Meal service not found" }, { status: 404 });
    const kindValue = kind as string;
    if (kindValue === "OPT_IN" && !svc.optInDaily) {
      return NextResponse.json({ error: `${svc.name} is served to every enrolled learner by default — no opt-in needed.` }, { status: 400 });
    }
    if (kindValue === "OPT_OUT" && svc.optInDaily) {
      return NextResponse.json({ error: `${svc.name} is optional — your child is only billed when you opt in, so there is nothing to skip.` }, { status: 400 });
    }
    const d = new Date(date); d.setHours(0, 0, 0, 0);
    if (isNaN(d.getTime()) || d < new Date(new Date().toDateString())) {
      return NextResponse.json({ error: "Pick today or a future date" }, { status: 400 });
    }
    const dup = await db.dailyMealException.findFirst({ where: { studentId, serviceId, date: d, kind: kindValue, status: { in: ["PENDING", "APPROVED"] } } });
    if (dup) return NextResponse.json({ error: `There is already a ${dup.status.toLowerCase()} request for ${svc.name} on that day.` }, { status: 409 });
    const parent = await db.user.findUnique({ where: { id: user.id }, select: { fullName: true } });
    const request = await db.dailyMealException.create({
      data: { schoolId, studentId, serviceId, date: d, kind: kindValue, reason: reason ? String(reason).slice(0, 300) : null, requestedByName: parent?.fullName ?? "Parent" },
    });
    return NextResponse.json({ request: { id: request.id, status: request.status } });
  }

  // ── staff self-service: SMS lesson-note alert opt-in/opt-out
  //    (iedupro user_notification_preferences parity — a teacher manages their
  //    own preference; enabling requires a phone on the staff record) ──
  if (body.action === "staff.set-sms-preference") {
    if (!user.staffId) return NextResponse.json({ error: "This account is not linked to a staff record" }, { status: 403 });
    const st = await db.staff.findUnique({ where: { id: user.staffId } });
    if (!st || st.schoolId !== schoolId) return NextResponse.json({ error: "Staff record not found" }, { status: 404 });
    const enabled = !!body.enabled;
    if (enabled && !st.phone) {
      return NextResponse.json({ error: "No phone number on your staff record yet — ask the administrator to add one before enabling SMS alerts." }, { status: 400 });
    }
    const updated = await db.staff.update({ where: { id: st.id }, data: { smsNotify: enabled } });
    return NextResponse.json({ smsNotify: updated.smsNotify });
  }

  // ── staff self-service: the appraisal lifecycle for ONE'S OWN record
  //    (wave 140 — save/submit the self-assessment, acknowledge the
  //    head's review; every action is ownership-checked on user.staffId) ──
  if (body.action === "appraisal.save-self" || body.action === "appraisal.submit-self" || body.action === "appraisal.acknowledge") {
    if (!user.staffId) return NextResponse.json({ error: "This account is not linked to a staff record" }, { status: 403 });
    const a = await db.staffAppraisal.findUnique({ where: { id: String(body.id ?? "") } });
    if (!a || a.schoolId !== schoolId || a.staffId !== user.staffId) {
      return NextResponse.json({ error: "Appraisal record not found" }, { status: 404 });
    }
    if (body.action === "appraisal.save-self" || body.action === "appraisal.submit-self") {
      if (a.status !== "DRAFT") return NextResponse.json({ error: "Your self-assessment has already been submitted." }, { status: 400 });
      const raw = (body.selfScores ?? {}) as Record<string, unknown>;
      const scores: Record<string, number> = {};
      for (const c of APPRAISAL_CRITERIA) {
        const n = Number(raw[c.key]);
        if (Number.isFinite(n) && n >= 1 && n <= 5) scores[c.key] = Math.round(n);
      }
      const complete = APPRAISAL_CRITERIA.every((c) => scores[c.key] != null);
      if (body.action === "appraisal.submit-self" && !complete) {
        return NextResponse.json({ error: "Score all seven criteria before submitting." }, { status: 400 });
      }
      const txt = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 3000) || null : null);
      await db.staffAppraisal.update({
        where: { id: a.id },
        data: {
          selfScores: Object.keys(scores).length ? JSON.stringify(scores) : undefined,
          selfAchievements: body.selfAchievements !== undefined ? txt(body.selfAchievements) : undefined,
          selfChallenges: body.selfChallenges !== undefined ? txt(body.selfChallenges) : undefined,
          selfGoals: body.selfGoals !== undefined ? txt(body.selfGoals) : undefined,
          ...(body.action === "appraisal.submit-self" ? { status: "SUBMITTED", submittedAt: new Date() } : {}),
        },
      });
      await audit({ schoolId, actor: { id: user.id, fullName: user.fullName ?? "Staff", role: user.role }, action: body.action === "appraisal.submit-self" ? "APPROVE" : "UPDATE", entityType: "StaffAppraisal", entityId: a.id, entityLabel: a.periodLabel, summary: `Self-assessment ${body.action === "appraisal.submit-self" ? "submitted" : "saved"} from the staff hub` });
      return NextResponse.json({ ok: true });
    }
    // acknowledge — the staff sign-off after the head's review
    if (a.status !== "REVIEWED") return NextResponse.json({ error: "The head's review is not complete yet." }, { status: 400 });
    await db.staffAppraisal.update({ where: { id: a.id }, data: { status: "ACKNOWLEDGED", acknowledgedAt: new Date() } });
    await audit({ schoolId, actor: { id: user.id, fullName: user.fullName ?? "Staff", role: user.role }, action: "ISSUE", entityType: "StaffAppraisal", entityId: a.id, entityLabel: a.periodLabel, summary: "Appraisal acknowledged from the staff hub" });
    return NextResponse.json({ ok: true });
  }

  // ── account.change-password — iEduPro manage_profile parity: any portal
  //    account (learner, parent or staff) may change their own password after
  //    verifying the current one. Rate-limited and audit-trailed like login. ──
  if (body.action === "account.change-password") {
    const rl = rateLimit(`pwchange:${user.id}`, 5, 10 * 60_000);
    if (!rl.ok) return NextResponse.json({ error: `Too many attempts — try again in ${Math.ceil(rl.retryAfterS / 60)} minute(s).` }, { status: 429 });
    const current = String(body.currentPassword ?? "");
    const next = String(body.newPassword ?? "");
    if (next.length < 6) return NextResponse.json({ error: "The new password must be at least 6 characters" }, { status: 400 });
    if (next === current) return NextResponse.json({ error: "The new password must be different from the current one" }, { status: 400 });
    const u = await db.user.findUnique({ where: { id: user.id } });
    if (!u || !(await verifyPassword(u.password, current))) {
      return NextResponse.json({ error: "Your current password is not correct" }, { status: 401 });
    }
    await db.user.update({ where: { id: u.id }, data: { password: await hashPassword(next) } });
    await audit({
      schoolId,
      actor: { id: u.id, fullName: u.fullName, role: u.role },
      action: "UPDATE",
      entityType: "user",
      entityId: u.id,
      entityLabel: u.email,
      summary: "Changed own password from the portal",
      req,
    });
    return NextResponse.json({ ok: true });
  }

  // ── wave 40 — portal messaging (parent/learner ⇄ school office) ──
  //    msg.send / msg.reply / msg.mark-read over the SAME MessageThread/Message
  //    tables the staff inbox uses, with the recipient list curated (see
  //    allowedMessagingContacts) so a parent can never address arbitrary staff.
  if (body.action === "msg.send" || body.action === "msg.reply" || body.action === "msg.mark-read") {
    if (user.role !== "PARENT" && user.role !== "STUDENT") {
      return NextResponse.json({ error: "Portal messaging is for parent and learner accounts" }, { status: 403 });
    }
    const MAX_SUBJECT = 120, MAX_BODY = 5000;

    if (body.action === "msg.send") {
      const { to, subject, body: text } = body;
      const contacts = await allowedMessagingContacts(schoolId, user);
      if (!contacts.some((c) => c.id === to)) {
        return NextResponse.json({ error: "That contact is not on your school-contact list" }, { status: 403 });
      }
      const subjectTrim = typeof subject === "string" ? subject.trim() : "";
      if (!subjectTrim || subjectTrim.length > MAX_SUBJECT) {
        return NextResponse.json({ error: `Subject is required (1–${MAX_SUBJECT} characters)` }, { status: 400 });
      }
      const textTrim = typeof text === "string" ? text.trim() : "";
      if (!textTrim || textTrim.length > MAX_BODY) {
        return NextResponse.json({ error: `Message body is required (1–${MAX_BODY} characters)` }, { status: 400 });
      }
      // one thread per unordered pair — either direction reuses the same thread
      let thread = await db.messageThread.findFirst({
        where: { schoolId, OR: [{ senderId: user.id, recipientId: to }, { senderId: to, recipientId: user.id }] },
      });
      if (!thread) {
        thread = await db.messageThread.create({
          data: { schoolId, subject: subjectTrim, senderId: user.id, recipientId: to, lastMessageAt: new Date() },
        });
      }
      const message = await db.message.create({ data: { threadId: thread.id, senderId: user.id, body: textTrim } });
      await db.messageThread.update({ where: { id: thread.id }, data: { lastMessageAt: new Date() } });
      return NextResponse.json({ threadId: thread.id, messageId: message.id });
    }

    if (body.action === "msg.reply") {
      const thread = typeof body.threadId === "string" ? await db.messageThread.findUnique({ where: { id: body.threadId } }) : null;
      if (!thread || thread.schoolId !== schoolId || (thread.senderId !== user.id && thread.recipientId !== user.id)) {
        return NextResponse.json({ error: "Thread not found" }, { status: 404 });
      }
      const textTrim = typeof body.body === "string" ? body.body.trim() : "";
      if (!textTrim || textTrim.length > MAX_BODY) {
        return NextResponse.json({ error: `Message body is required (1–${MAX_BODY} characters)` }, { status: 400 });
      }
      const message = await db.message.create({ data: { threadId: thread.id, senderId: user.id, body: textTrim } });
      await db.messageThread.update({ where: { id: thread.id }, data: { lastMessageAt: new Date() } });
      return NextResponse.json({ messageId: message.id });
    }

    // msg.mark-read
    const thread = typeof body.threadId === "string" ? await db.messageThread.findUnique({ where: { id: body.threadId } }) : null;
    if (!thread || thread.schoolId !== schoolId || (thread.senderId !== user.id && thread.recipientId !== user.id)) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }
    const r = await db.message.updateMany({
      where: { threadId: thread.id, senderId: { not: user.id }, readAt: null },
      data: { readAt: new Date() },
    });
    return NextResponse.json({ updated: r.count });
  }

  // ── wave 77 — parent self-service: online payments & the school shop ──
  //    Fees payments, prepaid/transport wallet top-ups and shop orders are
  //    parent (and, for fees/wallets, learner — iEduPro pay_invoice parity)
  //    actions; every request is scoped to the linked children or the signed-in
  //    learner's own record and rides the same payments engine the bursar's
  //    MoMo console uses (Hubtel live when keys exist, SIMULATED otherwise).
  if (["shop.order-create", "shop.order-pay", "shop.order-cancel", "fees.pay-online", "wallet.topup", "payment.check"].includes(body.action)) {
    if (user.role !== "PARENT" && !(user.role === "STUDENT" && ["fees.pay-online", "wallet.topup", "payment.check"].includes(body.action))) {
      return NextResponse.json({ error: "Only parent and learner accounts can pay online from the portal" }, { status: 403 });
    }
    const ownStudent = (studentId: unknown): string | null => {
      const sid = String(studentId ?? "");
      if (!sid) return null;
      // parents act for their linked children; a learner only for themself
      if (user.linkedStudentIds.includes(sid)) return sid;
      if (user.role === "STUDENT" && user.studentId === sid) return sid;
      return null;
    };

    if (body.action === "shop.order-create") {
      const studentId = ownStudent(body.studentId);
      if (!studentId) return NextResponse.json({ error: "You can only order for your own children" }, { status: 403 });
      const raw = Array.isArray(body.items) ? body.items : [];
      // merge duplicate lines (two rows of the same exercise book = one line, qty 2)
      const merged = new Map<string, number>();
      for (const it of raw) {
        const id = String(it?.itemId ?? "");
        const qty = Math.max(1, Math.round(Number(it?.qty) || 0));
        if (!id || qty <= 0) continue;
        merged.set(id, (merged.get(id) ?? 0) + qty);
      }
      if (!merged.size) return NextResponse.json({ error: "Add at least one item to the order" }, { status: 400 });
      const catalog = await db.shopItem.findMany({ where: { id: { in: [...merged.keys()] }, schoolId, active: true } });
      for (const [id, qty] of merged) {
        const item = catalog.find((c) => c.id === id);
        if (!item) return NextResponse.json({ error: "One of the items is no longer on sale — refresh the shop" }, { status: 400 });
        if (item.stock !== null && item.stock < qty) return NextResponse.json({ error: `Only ${item.stock} × ${item.name} left in stock` }, { status: 400 });
      }
      const totalCents = catalog.reduce((s, c) => s + c.priceCents * (merged.get(c.id) ?? 0), 0);
      const orderNo = await nextOrderNo(schoolId);
      const order = await db.shopOrder.create({
        data: {
          schoolId, orderNo, parentId: user.id, parentName: user.fullName, studentId,
          totalCents, deliveryNote: typeof body.deliveryNote === "string" ? body.deliveryNote.trim().slice(0, 300) || null : null,
          items: { create: catalog.map((c) => ({ itemId: c.id, name: c.name, priceCents: c.priceCents, qty: merged.get(c.id)! })) },
        },
        include: { items: true },
      });
      return NextResponse.json({
        ok: true,
        order: { id: order.id, orderNo: order.orderNo, total: order.totalCents, items: order.items.map((i) => ({ name: i.name, qty: i.qty, price: i.priceCents })) },
      });
    }

    if (body.action === "shop.order-pay") {
      const order = await db.shopOrder.findFirst({ where: { id: String(body.orderId ?? ""), parentId: user.id, schoolId } });
      if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
      if (order.status !== "PENDING_PAYMENT") return NextResponse.json({ error: order.status === "CANCELLED" ? "This order was cancelled" : "This order is already settled" }, { status: 409 });
      const r = await createPaymentRequest(db, {
        schoolId, studentId: order.studentId, purpose: "SHOP_ORDER", shopOrderId: order.id,
        amountCents: order.totalCents,
        method: body.method === "PAYMENT_LINK" ? "PAYMENT_LINK" : "MOMO_PROMPT",
        payerMsisdn: body.payerMsisdn || user.phone || undefined,
        channel: body.channel ?? null,
        provider: typeof body.provider === "string" ? body.provider : undefined,
        createdByName: `${user.fullName} (parent portal)`,
        description: `School shop order ${order.orderNo}`,
      });
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
      return NextResponse.json({
        ok: true,
        request: { id: r.request.id, clientReference: r.request.clientReference, status: r.request.status, checkoutUrl: r.request.checkoutUrl, provider: r.request.provider, amount: r.request.amountCents },
        payUrl: publicPayUrl(r.request),
      });
    }

    if (body.action === "shop.order-cancel") {
      const order = await db.shopOrder.findFirst({ where: { id: String(body.orderId ?? ""), parentId: user.id, schoolId } });
      if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
      if (order.status !== "PENDING_PAYMENT") return NextResponse.json({ error: "Only orders still awaiting payment can be cancelled — call the office for anything else" }, { status: 409 });
      await db.shopOrder.updateMany({
        where: { id: order.id, status: "PENDING_PAYMENT" },
        data: { status: "CANCELLED", cancelReason: "Cancelled by the parent" },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "fees.pay-online") {
      const studentId = ownStudent(body.studentId);
      if (!studentId) return NextResponse.json({ error: "You can only pay for your own record or your own children" }, { status: 403 });
      const invoice = await db.invoice.findFirst({ where: { id: String(body.invoiceId ?? ""), schoolId, studentId } });
      if (!invoice) return NextResponse.json({ error: "Invoice not found for this learner" }, { status: 404 });
      const balance = invoice.totalCents - invoice.discountCents - invoice.paidCents;
      if (balance <= 0) return NextResponse.json({ error: "This invoice is already fully settled" }, { status: 400 });
      const amountCents = body.amountCents === undefined || body.amountCents === null || body.amountCents === "" ? balance : Math.round(Number(body.amountCents));
      const r = await createPaymentRequest(db, {
        schoolId, studentId, purpose: "INVOICE", invoiceId: invoice.id, amountCents,
        method: body.method === "PAYMENT_LINK" ? "PAYMENT_LINK" : "MOMO_PROMPT",
        payerMsisdn: body.payerMsisdn || user.phone || undefined,
        channel: body.channel ?? null,
        provider: typeof body.provider === "string" ? body.provider : undefined,
        createdByName: `${user.fullName} (${user.role === "STUDENT" ? "learner" : "parent"} portal)`,
        description: `School fees — invoice ${invoice.invoiceNo}`,
      });
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
      return NextResponse.json({
        ok: true,
        request: { id: r.request.id, clientReference: r.request.clientReference, status: r.request.status, checkoutUrl: r.request.checkoutUrl, provider: r.request.provider, amount: r.request.amountCents },
        payUrl: publicPayUrl(r.request),
      });
    }

    if (body.action === "wallet.topup") {
      const studentId = ownStudent(body.studentId);
      if (!studentId) return NextResponse.json({ error: "You can only top up your own wallet or your own children's" }, { status: 403 });
      const walletKind = body.walletKind === "TRANSPORT" ? "TRANSPORT" : "PREPAID";
      const r = await createPaymentRequest(db, {
        schoolId, studentId, purpose: "WALLET", walletKind,
        amountCents: Math.round(Number(body.amountCents)),
        method: body.method === "MOMO_PROMPT" ? "MOMO_PROMPT" : "PAYMENT_LINK",
        payerMsisdn: body.payerMsisdn || user.phone || undefined,
        channel: body.channel ?? null,
        provider: typeof body.provider === "string" ? body.provider : undefined,
        createdByName: `${user.fullName} (${user.role === "STUDENT" ? "learner" : "parent"} portal)`,
        description: walletKind === "TRANSPORT" ? "Transport wallet top-up" : "Prepaid wallet top-up",
      });
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
      return NextResponse.json({
        ok: true,
        request: { id: r.request.id, clientReference: r.request.clientReference, status: r.request.status, checkoutUrl: r.request.checkoutUrl, provider: r.request.provider, amount: r.request.amountCents },
        payUrl: publicPayUrl(r.request),
      });
    }

    if (body.action === "payment.check") {
      const ownIds = user.role === "STUDENT" && user.studentId ? [user.studentId] : user.linkedStudentIds;
      const request = await db.paymentRequest.findFirst({
        where: { id: String(body.requestId ?? ""), schoolId, studentId: { in: ownIds } },
      });
      if (!request) return NextResponse.json({ error: "Payment request not found" }, { status: 404 });
      const updated = await checkPaymentRequest(db, request);
      return NextResponse.json({
        request: {
          id: updated.id, purpose: updated.purpose, amount: updated.amountCents, status: updated.status,
          appliedNote: updated.appliedNote, failureReason: updated.failureReason,
          checkoutUrl: updated.checkoutUrl, clientReference: updated.clientReference,
          shopOrderId: updated.shopOrderId, invoiceId: updated.invoiceId, walletKind: updated.walletKind,
        },
      });
    }
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
export const POST = tenantRoute(POST_impl);
