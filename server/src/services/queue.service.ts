import { Appointment, DoctorStatus, Patient, Visit, User } from '../models';
import { getTodayClinicDate, toClinicDate } from '../utils/clinic-date';
import { BadRequestError, ValidationError } from '../utils/errors';

export class QueueService {
  static async getTodayQueue(doctorId?: string, includeCompleted = false) {
    const today = getTodayClinicDate();

    // إذا طُلبت كشوفات اليوم كاملة (بما فيها المكتملة)، نجلب كافة كشوفات اليوم غير الملغاة
    let filter: any;
    if (includeCompleted) {
      filter = {
        clinicDate: today,
        status: { $ne: 'CANCELLED' },
      };
    } else {
      // نتحقق من كشوفات اليوم النشطة، وأيضاً الحجوزات السابقة غير المكتملة خلال آخر 90 يوماً فقط
      // (تحديد نافذة 90 يوماً يحمي سرعة الاستعلام ويمنع تراكم حجوزات منسية من سنوات قديمة)
      const minPastClinicDate = toClinicDate(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000));
      filter = {
        $or: [
          // 1. كشوفات اليوم (نشطة، بانتظار المحاسبة، أو مكتملة لليوم، مع استبعاد الملغاة فقط)
          {
            clinicDate: today,
            status: { $ne: 'CANCELLED' },
          },
          // 2. الحجوزات السابقة التي لم تكتمل بعد خلال آخر 90 يوماً
          {
            clinicDate: { $gte: minPastClinicDate, $lt: today },
            status: { $in: ['WAITING', 'IN_PROGRESS', 'BOOKED'] },
          },
        ],
      };
    }

    // إذا تم تمرير معرف طبيب محدد وليس 'all'، يتم الفلترة عليه
    if (doctorId && doctorId !== 'all') {
      filter.doctorId = doctorId;
    }

    const appointments = await Appointment.find(filter).sort({
      clinicDate: 1,
      queueOrder: 1,
      arrivedAt: 1,
      createdAt: 1,
    });

    const now = Date.now();
    const patientIds = Array.from(new Set(appointments.map((a) => String(a.patientId)).filter(Boolean)));
    const doctorIds = Array.from(new Set(appointments.map((a) => String(a.doctorId)).filter(Boolean)));
    const appointmentIds = appointments.map((a) => String(a.id));

    const [patientsList, doctorsList, visitsList] = appointments.length
      ? await Promise.all([
          Patient.find({ _id: { $in: patientIds } })
            .select('id fullName phone gender age dateOfBirth fileNumber')
            .lean(),
          User.find({ _id: { $in: doctorIds } }).select('id name').lean(),
          Visit.find({ appointmentId: { $in: appointmentIds } }).select('id appointmentId status').lean(),
        ])
      : [[], [], []];

    const patientMap = new Map<string, any>();
    for (const p of patientsList as any[]) {
      patientMap.set(String(p._id || p.id), p);
    }
    const doctorMap = new Map<string, any>();
    for (const d of doctorsList as any[]) {
      doctorMap.set(String(d._id || d.id), d);
    }
    const visitMap = new Map<string, any>();
    for (const v of visitsList as any[]) {
      visitMap.set(String(v.appointmentId), v);
    }

    return appointments.map((appt) => {
      const patient = patientMap.get(String(appt.patientId));
      const doctor = doctorMap.get(String(appt.doctorId));
      const visit = visitMap.get(String(appt.id));

      const arrivalTime = appt.arrivedAt || appt.createdAt;
      const waitingMinutes = arrivalTime
        ? Math.max(0, Math.floor((now - new Date(arrivalTime).getTime()) / 60000))
        : 0;

      const isPastAppointment = appt.clinicDate < today;

      const remaining = Boolean(appt.isExempt) ? 0 : Math.max(0, appt.remainingAmount || 0);
      const isPaid = Boolean(appt.isExempt) || appt.paymentStatus === 'PAID' || (appt.totalAmount > 0 && remaining === 0);
      const hasRem = !appt.isExempt && remaining > 0;

      const effectiveStatus =
        (appt.status === 'COMPLETED' && hasRem)
          ? 'PENDING_CHECKOUT'
          : appt.status;

      return {
        id: appt.id,
        queueNumber: appt.queueNumber,
        queueOrder: appt.queueOrder,
        clinicDate: appt.clinicDate,
        isPastAppointment,
        status: effectiveStatus,
        source: appt.source,
        type: appt.type,
        startTime: appt.startTime,
        scheduledAt: appt.scheduledAt,
        arrivedAt: appt.arrivedAt,
        waitingSince: arrivalTime ? new Date(arrivalTime).toISOString() : null,
        postponedCount: appt.postponedCount || 0,
        patientId: appt.patientId,
        patientName: patient?.fullName || 'Unknown',
        patientFileNumber: patient?.fileNumber || '',
        fileNumber: patient?.fileNumber || '',
        patientPhone: patient?.phone || '',
        patientGender: patient?.gender,
        patientAge: patient?.age,
        doctorId: appt.doctorId,
        doctorName: doctor?.name
          ? doctor.name.startsWith('د.') || doctor.name.startsWith('Dr.')
            ? doctor.name
            : `د. ${doctor.name}`
          : 'د. إسلام شكري',
        visitId: visit ? String(visit._id || visit.id) : null,
        waitingMinutes,
        totalAmount: appt.totalAmount || 0,
        paidAmount: appt.paidAmount || 0,
        remainingAmount: remaining,
        paymentStatus: appt.paymentStatus || 'UNPAID',
        isFullyPaid: isPaid,
        hasRemaining: hasRem,
        isExempt: Boolean(appt.isExempt),
      };
    });
  }

  static async getDoctorStatus(doctorId?: string) {
    let targetDoctorId = doctorId;
    if (!targetDoctorId) {
      const activeDoctors = await User.find({
        $or: [
          { role: 'DOCTOR' },
          { role: 'ADMIN', name: { $regex: /(د\.|دكتور|doctor|dr\.|عمر|omar)/i } },
        ],
        isActive: true,
        deletedAt: null,
      }).select('_id');
      const doctorIds = activeDoctors.map((doc) => doc.id);
      if (doctorIds.length > 0) {
        const latestStatus = await DoctorStatus.findOne({ _id: { $in: doctorIds } }).sort({
          updatedAt: -1,
        });
        targetDoctorId = latestStatus ? latestStatus.id : doctorIds[0];
      }
    }

    if (!targetDoctorId) {
      return {
        doctorId: '',
        status: 'AVAILABLE',
        updatedAt: new Date().toISOString(),
      };
    }

    const docStatus = await DoctorStatus.findById(targetDoctorId);
    if (!docStatus) {
      return {
        doctorId: targetDoctorId,
        status: 'AVAILABLE',
        updatedAt: new Date().toISOString(),
      };
    }

    return {
      doctorId: targetDoctorId,
      status: docStatus.status,
      updatedAt: docStatus.updatedAt ? docStatus.updatedAt.toISOString() : new Date().toISOString(),
    };
  }

  static async setDoctorStatus(doctorId: string, status?: string) {
    if (!status || !['AVAILABLE', 'BREAK'].includes(status)) {
      throw new ValidationError('Validation failed', [
        { path: 'status', message: 'Status must be AVAILABLE or BREAK' },
      ]);
    }

    const docStatus = await DoctorStatus.findByIdAndUpdate(
      doctorId,
      { _id: doctorId, status },
      { upsert: true, returnDocument: 'after' },
    );

    return {
      doctorId,
      status: docStatus.status,
      updatedAt: docStatus.updatedAt?.toISOString() || new Date().toISOString(),
    };
  }
}
