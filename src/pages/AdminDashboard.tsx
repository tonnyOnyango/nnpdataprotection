import { useState, useEffect, useCallback } from 'react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useIsMobile } from '@/hooks/use-mobile';
import { StatsCard } from '@/components/StatsCard';
import { ComplaintCard } from '@/components/ComplaintCard';
import { ComplaintDetail } from '@/components/ComplaintDetail';
import { BulkActionBar } from '@/components/BulkActionBar';
import { UserRoleManager } from '@/components/UserRoleManager';
import { DSARManager } from '@/components/DSARManager';
import { ComplaintTrendsChart } from '@/components/ComplaintTrendsChart';
import { CategoryBreakdownChart } from '@/components/CategoryBreakdownChart';
import { FeedbackAnalytics } from '@/components/FeedbackAnalytics';
import { FeedbackListView } from '@/components/FeedbackListView';
import { NewComplaintNotification } from '@/components/NewComplaintNotification';
import { NewDSARNotification } from '@/components/NewDSARNotification';
import { NotificationStatsWidget } from '@/components/NotificationStatsWidget';
import { ODPCReportDialog } from '@/components/ODPCReportDialog';
import ConsentManager from '@/components/ConsentManager';
import ROPAManager from '@/components/ROPAManager';
import BreachManager from '@/components/BreachManager';
import RetentionManager from '@/components/RetentionManager';
import { PortalResetCard } from '@/components/PortalResetCard';
import { Complaint, ComplaintStatus, ComplaintPriority, priorityLevels } from '@/types/complaint';
import { getComplaints, getComplaintStats, getComplaintById, bulkUpdateComplaintStatus } from '@/lib/complaintStore';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { exportToCSV, exportToPDF, exportAuditLogToCSV, exportAuditLogToPDF } from '@/lib/exportUtils';
import { toast } from 'sonner';
import {
  FileText,
  Clock,
  Search as SearchIcon,
  CheckCircle,
  XCircle,
  LayoutDashboard,
  Loader2,
  User,
  Users,
  Download,
  FileSpreadsheet,
  FileDown,
  ClipboardList,
  AlertTriangle,
  Activity,
  Filter,
  ChevronDown,
  ShieldCheck,
  BookOpen,
  ShieldAlert,
  Archive,
} from 'lucide-react';

interface NewComplaint {
  id: string;
  complainant_name: string;
  category: string;
  created_at: string;
}

interface NewDSARRequest {
  id: string;
  full_name: string;
  request_type: string;
  created_at: string;
}

const AdminDashboard = () => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, reviewing: 0, resolved: 0, rejected: 0, overdue: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'all' | 'overdue'>('all');
  const [priorityFilter, setPriorityFilter] = useState<ComplaintPriority | 'all'>('all');
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'mine' | 'unassigned'>('all');
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('complaints');
  const [newComplaintNotification, setNewComplaintNotification] = useState<NewComplaint | null>(null);
  const [newDSARNotification, setNewDSARNotification] = useState<NewDSARRequest | null>(null);
  const [dsarRefreshTrigger, setDsarRefreshTrigger] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { user, isAdmin, profileId } = useAuth();
  const isMobile = useIsMobile();

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredComplaints.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredComplaints.map(c => c.id)));
    }
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleBulkStatusChange = async (status: ComplaintStatus) => {
    const ids = Array.from(selectedIds);
    try {
      const count = await bulkUpdateComplaintStatus(ids, status);
      toast.success(`Updated ${count} complaint(s) to ${status}`);
      clearSelection();
      loadData();
    } catch {
      toast.error('Failed to update complaints');
    }
  };

  const selectedComplaints = complaints.filter(c => selectedIds.has(c.id));

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const complaintsData = await getComplaints();
      const statsData = await getComplaintStats();
      setComplaints(complaintsData);
      setStats(statsData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial data load
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time subscription for new complaints
  useEffect(() => {
    const channel = supabase
      .channel('admin-complaints')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'complaints',
        },
        (payload) => {
          const newComplaint = payload.new as NewComplaint;
          
          // Show toast notification
          toast.success('New Complaint Received', {
            description: `${newComplaint.complainant_name} - ${newComplaint.category.replace(/_/g, ' ')}`,
          });

          // Show visual notification
          setNewComplaintNotification(newComplaint);

          // Auto-dismiss after 10 seconds
          setTimeout(() => {
            setNewComplaintNotification((current) => 
              current?.id === newComplaint.id ? null : current
            );
          }, 10000);

          // Refresh the data
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData]);

  // Real-time subscription for new DSAR requests
  useEffect(() => {
    const channel = supabase
      .channel('admin-dsar')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'dsar_requests',
        },
        (payload) => {
          const newRequest = payload.new as NewDSARRequest;
          
          // Show toast notification
          toast.success('New DSAR Request Received', {
            description: `${newRequest.full_name} - ${newRequest.request_type.replace(/_/g, ' ')}`,
          });

          // Show visual notification
          setNewDSARNotification(newRequest);

          // Auto-dismiss after 10 seconds
          setTimeout(() => {
            setNewDSARNotification((current) => 
              current?.id === newRequest.id ? null : current
            );
          }, 10000);

          // Trigger DSAR refresh
          setDsarRefreshTrigger(prev => prev + 1);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleViewNewComplaint = (id: string) => {
    setNewComplaintNotification(null);
    handleViewComplaint(id);
  };

  const dismissComplaintNotification = () => {
    setNewComplaintNotification(null);
  };

  const handleViewNewDSAR = (id: string) => {
    setNewDSARNotification(null);
    setActiveTab('dsar');
  };

  const dismissDSARNotification = () => {
    setNewDSARNotification(null);
  };

  // Helper to check if complaint is overdue
  const isOverdue = (complaint: Complaint): boolean => {
    if (!complaint.deadlineAt) return false;
    if (complaint.status === 'resolved' || complaint.status === 'rejected') return false;
    return new Date(complaint.deadlineAt) < new Date();
  };

  const filteredComplaints = complaints
    .filter(complaint => {
      const matchesSearch = 
        complaint.complainantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        complaint.dataController.toLowerCase().includes(searchQuery.toLowerCase()) ||
        complaint.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (complaint.department?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
        (complaint.complainantId?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
      
      // Status filter (including overdue)
      let matchesStatus = false;
      if (statusFilter === 'all') {
        matchesStatus = true;
      } else if (statusFilter === 'overdue') {
        matchesStatus = isOverdue(complaint);
      } else {
        matchesStatus = complaint.status === statusFilter;
      }
      
      const matchesPriority = priorityFilter === 'all' || complaint.priority === priorityFilter;
      
      // Assignment filter
      let matchesAssignment = true;
      if (assignmentFilter === 'mine' && profileId) {
        matchesAssignment = complaint.assignedTo === profileId;
      } else if (assignmentFilter === 'unassigned') {
        matchesAssignment = !complaint.assignedTo;
      }
      
      return matchesSearch && matchesStatus && matchesPriority && matchesAssignment;
    })
    // Sort by priority (urgent first) then by date
    .sort((a, b) => {
      const priorityOrder: Record<ComplaintPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
      const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
      if (priorityDiff !== 0) return priorityDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const handleViewComplaint = async (id: string) => {
    const complaint = await getComplaintById(id);
    if (complaint) {
      setSelectedComplaint(complaint);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <Header />

      <main className="flex-1 py-8">
        <div className="container">
          {/* Page Header */}
          <div className="mb-8 animate-fade-in">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <LayoutDashboard className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="font-serif text-xl font-bold sm:text-2xl md:text-3xl">
                    DPO Dashboard
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    Manage data protection complaints
                  </p>
                </div>
              </div>
              
              {/* Logged in user info + Audit Export */}
              <div className="hidden items-center gap-2 sm:flex">
                {user && (
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      {user.email}
                    </span>
                  </div>
                )}
                <ODPCReportDialog />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-2">
                      <Activity className="h-4 w-4" />
                      Audit Log
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={async () => {
                        try {
                          await exportAuditLogToCSV();
                          toast.success('Audit log CSV downloaded');
                        } catch { toast.error('Failed to export audit log'); }
                      }}
                      className="gap-2"
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      Export as CSV
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={async () => {
                        try {
                          await exportAuditLogToPDF();
                          toast.success('Audit log PDF downloaded');
                        } catch { toast.error('Failed to export audit log'); }
                      }}
                      className="gap-2"
                    >
                      <FileDown className="h-4 w-4" />
                      Export as PDF
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>

          {/* Tabs for Complaints and User Management */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="animate-slide-up">
            <TabsList className="mb-6 w-full justify-start overflow-x-auto">
              <TabsTrigger value="complaints" className="gap-1.5 text-xs sm:gap-2 sm:text-sm">
                <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Complaints
              </TabsTrigger>
              <TabsTrigger value="dsar" className="gap-1.5 text-xs sm:gap-2 sm:text-sm">
                <ClipboardList className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                DSAR Requests
              </TabsTrigger>
              {isAdmin && (
                <TabsTrigger value="users" className="gap-1.5 text-xs sm:gap-2 sm:text-sm">
                  <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  User Roles
                </TabsTrigger>
              )}
              <TabsTrigger value="consent" className="gap-1.5 text-xs sm:gap-2 sm:text-sm">
                <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Consent
              </TabsTrigger>
              <TabsTrigger value="ropa" className="gap-1.5 text-xs sm:gap-2 sm:text-sm">
                <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ROPA
              </TabsTrigger>
              <TabsTrigger value="breaches" className="gap-1.5 text-xs sm:gap-2 sm:text-sm">
                <ShieldAlert className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Breaches
              </TabsTrigger>
              {isAdmin && (
                <TabsTrigger value="retention" className="gap-1.5 text-xs sm:gap-2 sm:text-sm">
                  <Archive className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  Retention
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="complaints" className="space-y-6">
              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-6">
                <StatsCard
                  title="Total Complaints"
                  value={stats.total}
                  icon={FileText}
                  variant="default"
                  onClick={() => setStatusFilter('all')}
                  active={statusFilter === 'all'}
                />
                <StatsCard
                  title="Pending"
                  value={stats.pending}
                  icon={Clock}
                  variant="pending"
                  onClick={() => setStatusFilter('pending')}
                  active={statusFilter === 'pending'}
                />
                <StatsCard
                  title="Reviewing"
                  value={stats.reviewing}
                  icon={SearchIcon}
                  variant="reviewing"
                  onClick={() => setStatusFilter('reviewing')}
                  active={statusFilter === 'reviewing'}
                />
                <StatsCard
                  title="Resolved"
                  value={stats.resolved}
                  icon={CheckCircle}
                  variant="resolved"
                  onClick={() => setStatusFilter('resolved')}
                  active={statusFilter === 'resolved'}
                />
                <StatsCard
                  title="Rejected"
                  value={stats.rejected}
                  icon={XCircle}
                  variant="rejected"
                  onClick={() => setStatusFilter('rejected')}
                  active={statusFilter === 'rejected'}
                />
                <StatsCard
                  title="Overdue"
                  value={stats.overdue}
                  icon={AlertTriangle}
                  variant="overdue"
                  onClick={() => setStatusFilter('overdue')}
                  active={statusFilter === 'overdue'}
                />
              </div>

              {/* Charts & Analytics */}
              <div className="grid gap-6 lg:grid-cols-2">
                <ComplaintTrendsChart complaints={complaints} />
                <CategoryBreakdownChart complaints={complaints} />
              </div>
              <FeedbackAnalytics />
              <NotificationStatsWidget />
              <FeedbackListView />

              {/* Search always visible */}
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by name, organization, department..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              {/* Collapsible Filters on Mobile */}
              <Collapsible open={!isMobile || filtersOpen} onOpenChange={setFiltersOpen}>
                {isMobile && (
                  <CollapsibleTrigger asChild>
                    <Button variant="outline" className="w-full gap-2">
                      <Filter className="h-4 w-4" />
                      Filters & Export
                      <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${filtersOpen ? 'rotate-180' : ''}`} />
                      {(statusFilter !== 'all' || priorityFilter !== 'all' || assignmentFilter !== 'all') && (
                        <span className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                          {[statusFilter !== 'all', priorityFilter !== 'all', assignmentFilter !== 'all'].filter(Boolean).length}
                        </span>
                      )}
                    </Button>
                  </CollapsibleTrigger>
                )}
                <CollapsibleContent>
                  <div className="mt-3 flex flex-col gap-3 sm:mt-0 sm:flex-row">
                    <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as ComplaintStatus | 'all' | 'overdue')}>
                      <SelectTrigger className="w-full sm:w-40">
                        <SelectValue placeholder="Filter by status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="reviewing">Reviewing</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="rejected">Rejected</SelectItem>
                        <SelectItem value="overdue">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="h-3 w-3 text-destructive" />
                            Overdue
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={priorityFilter} onValueChange={(v) => setPriorityFilter(v as ComplaintPriority | 'all')}>
                      <SelectTrigger className="w-full sm:w-40">
                        <SelectValue placeholder="Filter by priority" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Priorities</SelectItem>
                        {priorityLevels.map((p) => (
                          <SelectItem key={p.value} value={p.value}>
                            <div className="flex items-center gap-2">
                              <AlertTriangle className={`h-3 w-3 ${
                                p.value === 'urgent' ? 'text-red-500' :
                                p.value === 'high' ? 'text-amber-500' :
                                p.value === 'medium' ? 'text-blue-500' : 'text-muted-foreground'
                              }`} />
                              {p.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={assignmentFilter} onValueChange={(v) => setAssignmentFilter(v as 'all' | 'mine' | 'unassigned')}>
                      <SelectTrigger className="w-full sm:w-40">
                        <SelectValue placeholder="Assignment" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Assignments</SelectItem>
                        <SelectItem value="mine">
                          <div className="flex items-center gap-2">
                            <User className="h-3 w-3" />
                            Assigned to Me
                          </div>
                        </SelectItem>
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                      </SelectContent>
                    </Select>
                    
                    {/* Export Dropdown */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="w-full gap-2 sm:w-auto">
                          <Download className="h-4 w-4" />
                          Export
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            exportToCSV(filteredComplaints, 'odpc_complaints');
                            toast.success('CSV file downloaded');
                          }}
                          className="gap-2"
                        >
                          <FileSpreadsheet className="h-4 w-4" />
                          Export as CSV
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            exportToPDF(filteredComplaints, 'odpc_complaints');
                            toast.success('PDF report downloaded');
                          }}
                          className="gap-2"
                        >
                          <FileDown className="h-4 w-4" />
                          Export as PDF
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Bulk Action Bar */}
              {selectedIds.size > 0 && (
                <BulkActionBar
                  selectedCount={selectedIds.size}
                  onClearSelection={clearSelection}
                  onBulkStatusChange={handleBulkStatusChange}
                  onBulkExportCSV={() => {
                    exportToCSV(selectedComplaints, 'odpc_complaints_selected');
                    toast.success('CSV file downloaded');
                  }}
                  onBulkExportPDF={() => {
                    exportToPDF(selectedComplaints, 'odpc_complaints_selected');
                    toast.success('PDF report downloaded');
                  }}
                />
              )}

              {/* Select All / Complaints List */}
              <div className="space-y-4">
                {!isLoading && filteredComplaints.length > 0 && (
                  <div className="flex items-center gap-2 px-1">
                    <Checkbox
                      checked={selectedIds.size === filteredComplaints.length && filteredComplaints.length > 0}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all complaints"
                    />
                    <span className="text-sm text-muted-foreground">
                      Select all ({filteredComplaints.length})
                    </span>
                  </div>
                )}
                {isLoading ? (
                  <div className="card-elevated p-12 text-center">
                    <Loader2 className="mx-auto mb-4 h-12 w-12 text-primary animate-spin" />
                    <h3 className="mb-2 font-serif text-lg font-semibold">Loading Complaints</h3>
                    <p className="text-sm text-muted-foreground">
                      Please wait while we fetch the data...
                    </p>
                  </div>
                ) : filteredComplaints.length === 0 ? (
                  <div className="card-elevated p-12 text-center">
                    <FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
                    <h3 className="mb-2 font-serif text-lg font-semibold">No Complaints Found</h3>
                    <p className="text-sm text-muted-foreground">
                      {searchQuery || statusFilter !== 'all'
                        ? 'Try adjusting your search or filter criteria'
                        : 'No complaints have been submitted yet'}
                    </p>
                  </div>
                ) : (
                  filteredComplaints.map((complaint) => (
                    <ComplaintCard
                      key={complaint.id}
                      complaint={complaint}
                      onView={handleViewComplaint}
                      selectable
                      selected={selectedIds.has(complaint.id)}
                      onToggleSelect={toggleSelect}
                    />
                  ))
                )}
              </div>
            </TabsContent>

            <TabsContent value="dsar">
              <DSARManager refreshTrigger={dsarRefreshTrigger} />
            </TabsContent>

            {isAdmin && (
              <TabsContent value="users">
                <UserRoleManager />
              </TabsContent>
            )}

            <TabsContent value="consent">
              <ConsentManager />
            </TabsContent>

            <TabsContent value="ropa">
              <ROPAManager />
            </TabsContent>

            <TabsContent value="breaches">
              <BreachManager />
            </TabsContent>

            {isAdmin && (
              <TabsContent value="retention" className="space-y-6">
                <RetentionManager />
                <PortalResetCard />
              </TabsContent>
            )}
          </Tabs>

          {/* Complaint Detail Modal */}
          {selectedComplaint && (
            <ComplaintDetail
              complaint={selectedComplaint}
              open={!!selectedComplaint}
              onClose={() => setSelectedComplaint(null)}
              onUpdate={loadData}
            />
          )}

          {/* Real-time Notifications */}
          {newComplaintNotification && (
            <NewComplaintNotification
              complaint={newComplaintNotification}
              onView={handleViewNewComplaint}
              onDismiss={dismissComplaintNotification}
            />
          )}

          {newDSARNotification && (
            <NewDSARNotification
              request={newDSARNotification}
              onView={handleViewNewDSAR}
              onDismiss={dismissDSARNotification}
            />
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default AdminDashboard;
