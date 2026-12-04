/** Where the project stands: `Đang triển khai`, `Hoàn thành`, `Kế hoạch`. */
export const RESEARCH_PROJECT_STATUSES = ['planned', 'ongoing', 'completed'] as const
export type ResearchProjectStatus = (typeof RESEARCH_PROJECT_STATUSES)[number]

/** An admin must approve a project before it can be seen on the website. */
export const RESEARCH_APPROVAL_STATUSES = ['pending', 'approved', 'rejected'] as const
/** `draft`: written by a member and not sent yet. */
export const RESEARCH_RECORD_APPROVAL_STATUSES = ['draft', ...RESEARCH_APPROVAL_STATUSES] as const
export type ResearchApprovalStatus = (typeof RESEARCH_RECORD_APPROVAL_STATUSES)[number]
