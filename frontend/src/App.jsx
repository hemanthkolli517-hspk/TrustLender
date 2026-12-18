import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LandingPage } from "./pages/LandingPage";
import { AuthPage } from "./pages/AuthPage";
import { BorrowerDashboard } from "./pages/BorrowerDashboard";
import { LoanApplicationPage } from "./pages/LoanApplicationPage";
import { RiskResultsPage } from "./pages/RiskResultsPage";
import { LenderDashboard } from "./pages/LenderDashboard";
import { LoanReviewPage } from "./pages/LoanReviewPage";
import { SmartContractPage } from "./pages/SmartContractPage";
import { RepaymentPage } from "./pages/RepaymentPage";
import { BlockchainHistoryPage } from "./pages/BlockchainHistoryPage";
import { IpfsDocumentsPage } from "./pages/IpfsDocumentsPage";
import { AuditorDashboard } from "./pages/AuditorDashboard";

function ProtectedRoute({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  if (roles && !roles.includes(user.role)) {
    const home =
      user.role === "lender" ? "/lender" : user.role === "auditor" ? "/auditor" : "/borrower";
    return <Navigate to={home} replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/borrower"
            element={
              <ProtectedRoute roles={["borrower"]}>
                <BorrowerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/apply"
            element={
              <ProtectedRoute roles={["borrower"]}>
                <LoanApplicationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/risk-results"
            element={
              <ProtectedRoute>
                <RiskResultsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lender"
            element={
              <ProtectedRoute roles={["lender"]}>
                <LenderDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lender/review"
            element={
              <ProtectedRoute roles={["lender"]}>
                <LoanReviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/smart-contracts"
            element={
              <ProtectedRoute>
                <SmartContractPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/repayment"
            element={
              <ProtectedRoute roles={["borrower", "lender"]}>
                <RepaymentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/blockchain-history"
            element={
              <ProtectedRoute>
                <BlockchainHistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ipfs-documents"
            element={
              <ProtectedRoute>
                <IpfsDocumentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/auditor"
            element={
              <ProtectedRoute>
                <AuditorDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
