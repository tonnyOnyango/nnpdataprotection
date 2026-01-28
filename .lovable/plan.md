
## Plan: Complaint Assignment and Overdue Complaints Dashboard

This plan implements two features:
1. **Complaint Assignment** - Allow DPOs to assign complaints to specific team members
2. **Overdue Complaints Filter and Stats Card** - Quick visibility into items needing immediate attention

---

### Feature 1: Complaint Assignment

The database already has an `assigned_to` column (UUID) in the `complaints` table - we just need to implement the UI and logic.

**Type Updates (`src/types/complaint.ts`)**
- Add `assignedTo?: string` field to the `Complaint` interface
- Add `assignedToName?: string` field for displaying the assignee's name

**Store Updates (`src/lib/complaintStore.ts`)**
- Update all mapping functions to include `assignedTo` from `assigned_to`
- Add new function `updateComplaintAssignment(id: string, assignedTo: string | null)` 
- Add function `getTeamMembers()` to fetch users with DPO or admin roles for the assignment dropdown
- Modify `getComplaints()` to optionally join profiles for assignee name

**ComplaintDetail Updates (`src/components/ComplaintDetail.tsx`)**
- Add "Assign To" section in DPO Actions
- Create a Select dropdown populated with team members (DPOs and admins)
- Show current assignee with avatar/name
- Log assignment changes to activity log

**ComplaintCard Updates (`src/components/ComplaintCard.tsx`)**
- Display assigned team member with avatar icon if assigned
- Show "Unassigned" indicator for unassigned complaints

**AdminDashboard Updates (`src/pages/AdminDashboard.tsx`)**
- Add "Assigned to Me" filter option
- Add "Unassigned" filter option

---

### Feature 2: Overdue Complaints Filter and Stats Card

**Stats Enhancement (`src/lib/complaintStore.ts`)**
- Modify `getComplaintStats()` to also return `overdue` count
- Calculate overdue based on `deadline_at < now()` and status not resolved/rejected

**StatsCard Addition (`src/pages/AdminDashboard.tsx`)**
- Add new "Overdue" StatsCard with `AlertTriangle` icon
- Use destructive/red variant for visual urgency
- Add click handler to filter by overdue complaints

**Filter Enhancement (`src/pages/AdminDashboard.tsx`)**
- Add "Overdue" option to the status filter dropdown
- Filter logic: show complaints where `deadline_at < now()` and status is pending/reviewing

**ComplaintCard Visual Update (`src/components/ComplaintCard.tsx`)**
- Add subtle red border/highlight for overdue complaints

---

### Implementation Details

**New Types**
```text
// In src/types/complaint.ts
interface TeamMember {
  userId: string;
  fullName: string;
  email: string;
  roles: string[];
}
```

**Database Functions Needed**
None - the `assigned_to` column already exists and is a UUID type that can reference a user

**Files to Modify**

| File | Changes |
|------|---------|
| `src/types/complaint.ts` | Add `assignedTo`, `assignedToName`, and `TeamMember` interface |
| `src/lib/complaintStore.ts` | Add assignment functions, update stats for overdue count, update mappers |
| `src/components/ComplaintCard.tsx` | Show assignee, add overdue highlight |
| `src/components/ComplaintDetail.tsx` | Add assignment dropdown in DPO Actions |
| `src/pages/AdminDashboard.tsx` | Add Overdue stats card, add overdue/assignment filters |

---

### UI Flow: Assignment

```text
1. DPO opens complaint detail
2. In "DPO Actions" section, sees "Assign To" dropdown
3. Dropdown shows: "Unassigned", followed by list of DPOs/Admins
4. DPO selects a team member
5. On Save:
   - Updates assigned_to in database
   - Logs activity (assignment_changed)
   - Optionally sends notification to assignee
6. ComplaintCard shows small avatar/name of assignee
```

---

### UI Flow: Overdue Filter

```text
1. Dashboard loads with new stats grid (6 cards now instead of 5)
2. "Overdue" card shows count of overdue complaints in red
3. User can:
   - Click the Overdue stats card to filter
   - Use status filter dropdown to select "Overdue"
4. Filtered list shows only overdue complaints
5. Overdue complaints have subtle red border for emphasis
```

---

### Technical Notes

**Fetching Team Members**
- Query `profiles` table joined with `user_roles` 
- Filter for roles containing 'dpo' or 'admin'
- Return list with userId, fullName, and email

**Overdue Calculation**
- Compare `deadline_at` with current date
- Only count complaints where status is 'pending' or 'reviewing'
- Use client-side filtering initially (data already loaded)

**Activity Logging**
- When assignment changes, log with action `assignment_changed`
- Include old assignee and new assignee names in log entry

---

### Stats Grid Layout

Current layout (5 cards):
```text
| Total | Pending | Reviewing | Resolved | Rejected |
```

New layout (6 cards):
```text
| Total | Pending | Reviewing | Resolved | Rejected | Overdue |
```

On smaller screens, grid adjusts to 2-3 columns automatically.
