

## Suggested Improvements for the Data Protection Portal

After reviewing the full codebase, here are actionable improvements grouped by category:

---

### 1. Dark Mode Toggle
The portal uses a navy theme but lacks a user-facing dark/light mode switch. Add a theme toggle in the Header using `next-themes` (already installed) for accessibility and user preference.

**Changes:** Add `ThemeProvider` in `App.tsx`, add toggle button in `Header.tsx`.

---

### 2. Email Notifications for Complainants
Currently `sendNotification` is called on status changes but there's no confirmation the complainant gets updates on follow-ups or resolution details. Add email notifications when:
- A follow-up message is sent by the DPO
- A complaint reaches "resolved" or "rejected" with a summary

**Changes:** Update `AdminFollowups.tsx` to trigger notification on follow-up send. Update `send-notification` edge function with new templates.

---

### 3. Dashboard Analytics — Category Breakdown Chart
The admin dashboard has a trends chart but no breakdown by complaint category. Add a pie/donut chart showing complaint distribution by category to help the DPO identify systemic issues.

**Changes:** New `CategoryBreakdownChart` component using Recharts, added to the dashboard stats tab.

---

### 4. Bulk Actions on Complaints
Currently complaints are managed one-by-one. Add checkboxes to complaint cards and a bulk action bar for:
- Bulk status change (e.g., mark multiple as "resolved")
- Bulk export selected complaints to PDF/CSV

**Changes:** Add selection state to `AdminDashboard.tsx`, checkbox to `ComplaintCard.tsx`, bulk action toolbar.

---

### 5. Complainant Feedback on Resolution
After a complaint is resolved, allow the complainant to rate the resolution (satisfied/unsatisfied) via the tracking page. This creates an accountability loop.

**Changes:** New `resolution_feedback` table, update `TrackComplaint.tsx` to show feedback form for resolved complaints, new database migration.

---

### 6. Auto-Escalation for Overdue Complaints
The portal tracks deadlines but doesn't auto-escalate. Add a scheduled edge function (or trigger) that:
- Flags complaints approaching deadline (2 days before)
- Sends an alert email to the DPO for overdue items

**Changes:** New edge function `check-deadlines`, update notification templates.

---

### 7. Accessibility Improvements
- Add `aria-label` attributes to icon-only buttons (e.g., download, close)
- Ensure all form fields have proper `aria-describedby` for error messages
- Add keyboard navigation support to the complaint detail dialog

**Changes:** Update `ComplaintDetail.tsx`, `Header.tsx`, form components with ARIA attributes.

---

### 8. Mobile-Responsive Admin Dashboard
The admin dashboard uses grid layouts that may not adapt well on small screens. Audit and improve:
- Collapsible filter bar on mobile
- Stacked stats cards
- Swipeable tabs

**Changes:** Responsive Tailwind adjustments in `AdminDashboard.tsx`.

---

### 9. Password Reset Flow
The auth page supports login/signup but lacks a "Forgot Password" flow. Add password reset using the built-in auth capabilities.

**Changes:** Update `Auth.tsx` with reset password form, call `supabase.auth.resetPasswordForEmail()`.

---

### 10. Audit Log Export
Activity history exists per-complaint but there's no way to export a full audit trail. Add an "Export Audit Log" button in the admin dashboard.

**Changes:** New export function in `exportUtils.ts`, button in dashboard.

---

Let me know which improvements you'd like to implement, or I can start with a specific subset.

