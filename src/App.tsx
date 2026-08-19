import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { CookieConsent } from "@/components/CookieConsent";
import { ScrollToTop } from "@/components/ScrollToTop";
import Index from "./pages/Index";
import SubmitComplaint from "./pages/SubmitComplaint";
import ComplaintSuccess from "./pages/ComplaintSuccess";
import TrackComplaint from "./pages/TrackComplaint";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import AdminDashboard from "./pages/AdminDashboard";
import Auth from "./pages/Auth";
import DSARRequest from "./pages/DSARRequest";
import DSARSuccess from "./pages/DSARSuccess";
import TrackDSAR from "./pages/TrackDSAR";
import NotFound from "./pages/NotFound";
import Unsubscribe from "./pages/Unsubscribe";
import MyRequests from "./pages/MyRequests";
import ConsentSign from "./pages/ConsentSign";
import VerifyConsentPack from "./pages/VerifyConsentPack";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/submit" element={<SubmitComplaint />} />
              <Route path="/submit/success" element={<ComplaintSuccess />} />
              <Route path="/track" element={<TrackComplaint />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/dsar" element={<DSARRequest />} />
              <Route path="/dsar/success" element={<DSARSuccess />} />
              <Route path="/dsar/track" element={<TrackDSAR />} />
              <Route path="/unsubscribe" element={<Unsubscribe />} />
              <Route path="/my-requests" element={<MyRequests />} />
              <Route path="/consent/sign" element={<ConsentSign />} />
              <Route path="/verify/:code" element={<VerifyConsentPack />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireDPO>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            <CookieConsent />
            <ScrollToTop />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
