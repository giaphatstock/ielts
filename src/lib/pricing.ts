export type PlanId = "single_skill" | "classroom" | "individual";
export type SingleSkillOption = "reading" | "listening";

export interface CommercialPlan {
  id: PlanId;
  badge?: { vi: string; en: string };
  name: { vi: string; en: string };
  tagline: { vi: string; en: string };
  unitPriceVnd: number;
  billingUnit: { vi: string; en: string };
  durationDays: number;
  minSeats: number;
  writingQuota: number;
  speakingQuota: number;
  allFourSkills: boolean;
  selectableSkills?: SingleSkillOption[];
  features: { vi: string[]; en: string[] };
}

export const COMMERCIAL_PLANS: CommercialPlan[] = [
  {
    id: "single_skill",
    name: {
      vi: "Single Skill",
      en: "Single Skill",
    },
    tagline: {
      vi: "Tập trung chuyên sâu 1 kỹ năng Reading hoặc Listening chuẩn máy tính",
      en: "Focused mastery of 1 skill (Reading or Listening) on computer-delivered format",
    },
    unitPriceVnd: 199_000,
    billingUnit: {
      vi: "/ tháng",
      en: "/ month",
    },
    durationDays: 30,
    minSeats: 1,
    writingQuota: 0,
    speakingQuota: 0,
    allFourSkills: false,
    selectableSkills: ["reading", "listening"],
    features: {
      vi: [
        "Chọn 1 kỹ năng: Reading (mặc định) hoặc Listening",
        "Luyện tập & Thi thử bấm giờ không giới hạn",
        "Chấm điểm tức thì, giải thích & highlight dẫn chứng trong bài",
        "Phân tích lỗi sai chi tiết theo từng dạng câu hỏi",
        "3 chế độ giao diện Light / Dark / Eye Care đọc 60 phút không mỏi mắt",
        "AI Full Grading (Writing/Speaking): Không áp dụng",
      ],
      en: [
        "Choose 1 skill: Reading (default) or Listening",
        "Unlimited practice & timed Computer-Delivered mock tests",
        "Instant answer-key grading & passage evidence highlighting",
        "Detailed mistake analytics by IELTS question type",
        "3-theme Eye Care mode for 60-minute reading comfort",
        "AI Full Grading (Writing/Speaking): Not applicable",
      ],
    },
  },
  {
    id: "individual",
    badge: {
      vi: "Phổ biến nhất",
      en: "Most Popular",
    },
    name: {
      vi: "Individual",
      en: "Individual",
    },
    tagline: {
      vi: "Trọn bộ 4 kỹ năng & Giám khảo AI chấm chi tiết chuẩn 4 tiêu chí IELTS",
      en: "Complete 4-skill prep with AI Examiner grading across all 4 official IELTS criteria",
    },
    unitPriceVnd: 599_000,
    billingUnit: {
      vi: "/ tháng",
      en: "/ month",
    },
    durationDays: 30,
    minSeats: 1,
    writingQuota: 16,
    speakingQuota: 12,
    allFourSkills: true,
    features: {
      vi: [
        "Đủ 4 kỹ năng: Listening, Reading, Writing, Speaking",
        "16 lượt chấm Full Writing AI (4 tiêu chí + bài mẫu Band 8.0+)",
        "12 lượt thi & chấm Full Speaking AI với Examiner nhép môi real-time",
        "Phòng thi Full Test chuẩn IDP/BC + Chống gian lận 3-Strike",
        "Đồng bộ kho đề Forecast & Academic mới nhất từ GitHub",
        "3 chế độ giao diện Light / Dark / Eye Care + Lưu ghi chú vĩnh viễn",
      ],
      en: [
        "All 4 skills: Listening, Reading, Writing, Speaking",
        "16 Full Writing AI gradings (4 criteria + Band 8.0+ upgraded essay)",
        "12 Full Speaking AI exams with real-time lip-synced Examiner",
        "Authentic IDP/BC Full Test Room + 3-Strike Anti-Cheat Proctoring",
        "Always up-to-date Academic & Forecast exam bank synced via GitHub",
        "3-theme Light / Dark / Eye Care + persistent study notes",
      ],
    },
  },
  {
    id: "classroom",
    badge: {
      vi: "Dành cho Trung tâm & Lớp học",
      en: "For Centers & Classrooms",
    },
    name: {
      vi: "Classroom",
      en: "Classroom",
    },
    tagline: {
      vi: "Không gian quản trị lớp học B2B cho giáo viên & trung tâm IELTS (tối thiểu 20 học viên)",
      en: "Multi-tenant B2B workspace for teachers & IELTS centers (minimum 20 students)",
    },
    unitPriceVnd: 300_000,
    billingUnit: {
      vi: "/ tháng / học sinh",
      en: "/ month / student",
    },
    durationDays: 30,
    minSeats: 20,
    writingQuota: 8,
    speakingQuota: 4,
    allFourSkills: true,
    features: {
      vi: [
        "Mỗi học sinh: Đủ 4 kỹ năng + 8 lượt Full Writing + 4 lượt Full Speaking / tháng",
        "Tự động khởi tạo Không gian lớp học (Organization) & Mã mời học sinh",
        "Dashboard Giáo viên: Giao đề thi thử cho cả lớp, theo dõi điểm & tiến độ",
        "Báo cáo cảnh báo gian lận (thoát toàn màn hình / chuyển tab) xuất CSV",
        "Quản lý ghế ngồi linh hoạt, cấp phát và thu hồi quyền học sinh tức thì",
        "Tối thiểu 20 học sinh (từ 6.000.000 ₫ / tháng)",
      ],
      en: [
        "Per student: All 4 skills + 8 Full Writing + 4 Full Speaking / month",
        "Auto-provisioned Organization Workspace & Student Invite Links",
        "Teacher Dashboard: Assign mock tests & monitor class band scores",
        "Proctoring violation report (tab switch / fullscreen exit) with CSV export",
        "Flexible seat allocation & instant student onboarding",
        "Minimum 20 students (starting from 6,000,000 ₫ / month)",
      ],
    },
  },
];

export const CLASSROOM_MIN_SEATS = 20;
export const CLASSROOM_UNIT_PRICE_VND = 300_000;

export function calculatePlanTotalVnd(planId: PlanId, seatCount = 1): number {
  const plan = COMMERCIAL_PLANS.find((p) => p.id === planId);
  if (!plan) return 0;
  if (planId === "classroom") {
    const validSeats = Math.max(CLASSROOM_MIN_SEATS, Math.floor(seatCount));
    return validSeats * CLASSROOM_UNIT_PRICE_VND;
  }
  return plan.unitPriceVnd;
}
