import { useState, useEffect, useCallback } from 'react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { StatsCard } from '@/components/StatsCard';
import { ComplaintCard } from '@/components/ComplaintCard';
import { ComplaintDetail } from '@/components/ComplaintDetail';
import { UserRoleManager } from '@/components/UserRoleManager';
import { DSARManager } from '@/components/DSARManager';
import { ComplaintTrendsChart } from '@/components/ComplaintTrendsChart';
import { NewComplaintNotification } from '@/components/NewComplaintNotification';
import { Complaint, ComplaintStatus } from '@/types/complaint';
import { getComplaints, getComplaintStats, getComplaintById } from '@/lib/complaintStore';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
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
import { exportToCSV, exportToPDF } from '@/lib/exportUtils';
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
} from 'lucide-react';

interface NewComplaint {
  id: string;
  complainant_name: string;
  category: string;
  created_at: string;
}

const AdminDashboard = () => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, reviewing: 0, resolved: 0, rejected: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'all'>('all');
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('complaints');
  const [newComplaintNotification, setNewComplaintNotification] = useState<NewComplaint | null>(null);
  const { user, isAdmin } = useAuth();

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

  const handleViewNewComplaint = (id: string) => {
    setNewComplaintNotification(null);
    handleViewComplaint(id);
  };

  const dismissNotification = () => {
    setNewComplaintNotification(null);
  };

  const filteredComplaints = complaints.filter(complaint => {
    const matchesSearch = 
      complaint.complainantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      complaint.dataController.toLowerCase().includes(searchQuery.toLowerCase()) ||
      complaint.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (complaint.department?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      (complaint.complainantId?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
    
    const matchesStatus = statusFilter === 'all' || complaint.status === statusFilter;
    
    return matchesSearch && matchesStatus;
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
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <LayoutDashboard className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="font-serif text-2xl font-bold md:text-3xl">
                    DPO Dashboard
                  </h1>
                  <p className="text-muted-foreground">
                    Manage and respond to data protection complaints
                  </p>
                </div>
              </div>
              
              {/* Logged in user info */}
              {user && (
                <div className="hidden items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 sm:flex">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {user.email}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Tabs for Complaints and User Management */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="animate-slide-up">
            <TabsList className="mb-6">
              <TabsTrigger value="complaints" className="gap-2">
                <FileText className="h-4 w-4" />
                Complaints
              </TabsTrigger>
              <TabsTrigger value="dsar" className="gap-2">
                <ClipboardList className="h-4 w-4" />
                DSAR Requests
              </TabsTrigger>
              {isAdmin && (
                <TabsTrigger value="users" className="gap-2">
                  <Users className="h-4 w-4" />
                  User Roles
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="complaints" className="space-y-6">
              {/* Stats Grid */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <StatsCard
                  title="Total Complaints"
                  value={stats.total}
                  icon={FileText}
                  variant="default"
                />
                <StatsCard
                  title="Pending"
                  value={stats.pending}
                  icon={Clock}
                  variant="pending"
                />
                <StatsCard
                  title="Reviewing"
                  value={stats.reviewing}
                  icon={SearchIcon}
                  variant="reviewing"
                />
                <StatsCard
                  title="Resolved"
                  value={stats.resolved}
                  icon={CheckCircle}
                  variant="resolved"
                />
                <StatsCard
                  title="Rejected"
                  value={stats.rejected}
                  icon={XCircle}
                  variant="rejected"
                />
              </div>

              {/* Trends Chart */}
              <ComplaintTrendsChart complaints={complaints} />

              {/* Filters and Export */}
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="relative flex-1">
                  <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, organization, department, ID, or category..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as ComplaintStatus | 'all')}>
                  <SelectTrigger className="w-full sm:w-48">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="reviewing">Reviewing</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
                
                {/* Export Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="gap-2">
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

              {/* Complaints List */}
              <div className="space-y-4">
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
                    />
                  ))
                )}
              </div>
            </TabsContent>

            <TabsContent value="dsar">
              <DSARManager />
            </TabsContent>

            {isAdmin && (
              <TabsContent value="users">
                <UserRoleManager />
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

          {/* Real-time Notification */}
          {newComplaintNotification && (
            <NewComplaintNotification
              complaint={newComplaintNotification}
              onView={handleViewNewComplaint}
              onDismiss={dismissNotification}
            />
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default AdminDashboard;
