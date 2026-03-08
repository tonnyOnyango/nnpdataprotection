
## Plan: Add "Assigned to Me" Filter

This feature will properly filter complaints to show only those assigned to the current logged-in DPO/admin user.

---

### Current Issue

The existing "mine" filter in `AdminDashboard.tsx` (line 227-229) doesn't work correctly:
```typescript
if (assignmentFilter === 'mine' && user) {
  matchesAssignment = !!complaint.assignedTo; // Wrong! Just checks if assigned to anyone
}
```

It needs to compare `complaint.assignedTo` with the current user's **profile ID**.

---

### Data Model Understanding

- `profiles.id` = Profile UUID (used in `complaints.assigned_to`)
- `profiles.user_id` = Auth user UUID (from `auth.users`)
- `complaint.assignedTo` = Profile ID of the assignee

To filter "Assigned to Me", we need to:
1. Get the current user's `user_id` from auth
2. Look up their `profile.id` from the profiles table
3. Compare `complaint.assignedTo === profile.id`

---

### Implementation Approach

**Option A: Fetch profile ID in dashboard (Simpler, localized change)**
- Add state for `currentUserProfileId` in AdminDashboard
- Fetch it on mount using the auth user's ID
- Use it in the filter logic

**Option B: Add profile ID to auth context (Reusable across app)**
- Extend `useAuth` to include `profileId`
- Fetch it alongside role checking
- Available everywhere auth context is used

**Recommended: Option B** - More maintainable and useful for future features

---

### Changes Required

**1. Update `src/hooks/useAuth.tsx`**
- Add `profileId: string | null` to AuthContextType
- Fetch profile ID when user logs in (alongside role checking)
- Return `profileId` in the context value

**2. Update `src/pages/AdminDashboard.tsx`**
- Get `profileId` from `useAuth()`
- Update the assignment filter logic:
  ```typescript
  if (assignmentFilter === 'mine' && profileId) {
    matchesAssignment = complaint.assignedTo === profileId;
  }
  ```
- Update the dropdown label from "Assigned" to "Assigned to Me" for clarity

---

### File Changes

| File | Change |
|------|--------|
| `src/hooks/useAuth.tsx` | Add `profileId` state and fetch logic |
| `src/pages/AdminDashboard.tsx` | Use `profileId` in "mine" filter, update dropdown label |

---

### Updated Filter Logic

```typescript
// In AdminDashboard.tsx filteredComplaints filter
let matchesAssignment = true;
if (assignmentFilter === 'mine' && profileId) {
  matchesAssignment = complaint.assignedTo === profileId;
} else if (assignmentFilter === 'unassigned') {
  matchesAssignment = !complaint.assignedTo;
}
```

---

### Updated Auth Context Interface

```typescript
interface AuthContextType {
  // ... existing fields
  profileId: string | null; // NEW: Current user's profile ID for assignment matching
}
```

---

### Profile Fetch Logic (in useAuth)

```typescript
const fetchProfileId = async (userId: string) => {
  const { data } = await supabase
    .from('profiles')
    .select('id')
    .eq('user_id', userId)
    .single();
  
  if (data) {
    setProfileId(data.id);
  }
};
```

This is called alongside `checkRoles()` when a user logs in.

---

### UI Improvement

Update the assignment filter dropdown to be clearer:

```typescript
<SelectItem value="mine">
  <div className="flex items-center gap-2">
    <User className="h-3 w-3" />
    Assigned to Me
  </div>
</SelectItem>
```
