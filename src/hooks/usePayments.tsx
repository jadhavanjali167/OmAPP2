import React, { useState, createContext, useContext, ReactNode } from 'react';
import { Payment, PaymentStatus } from '../types';
import { databaseService } from '../services/databaseService';
import { useDatabase } from './useDatabase';

interface PaymentContextType {
  payments: Payment[];
  loading: boolean;
  createPayment: (data: Partial<Payment>) => Promise<Payment>;
  updatePayment: (id: string, data: Partial<Payment>) => Promise<Payment>;
  deletePayment: (id: string) => Promise<void>;
  getPayment: (id: string) => Payment | undefined;
  getPaymentsByDocument: (documentId: string) => Payment[];
  updatePaymentStatus: (id: string, status: PaymentStatus) => Promise<void>;
}

const PaymentContext = createContext<PaymentContextType | undefined>(undefined);

const mockPayments: Payment[] = [];

export function usePayments() {
  const context = useContext(PaymentContext);
  if (context === undefined) {
    throw new Error('usePayments must be used within a PaymentProvider');
  }
  return context;
}

export function PaymentProvider({ children }: { children: ReactNode }) {
  const [payments, setPayments] = useState<Payment[]>(mockPayments);
  const [loading, setLoading] = useState(false);
  const { isConnected } = useDatabase();

  // Load payments from database on mount
  React.useEffect(() => {
    if (isConnected) {
      loadPaymentsFromDatabase();
    }
  }, [isConnected]);

  const loadPaymentsFromDatabase = async () => {
    if (!isConnected) return;
    
    setLoading(true);
    try {
      const result = await databaseService.getPayments();
      if (result.success && result.data) {
        const dbPayments: Payment[] = result.data.map((row: any) => ({
          id: row.id.toString(),
          documentId: row.document_id.toString(),
          agreementValue: parseFloat(row.agreement_value),
          considerationAmount: parseFloat(row.consideration_amount),
          dhcAmount: parseFloat(row.dhc_amount),
          totalAmount: parseFloat(row.total_amount),
          paidAmount: parseFloat(row.paid_amount),
          pendingAmount: parseFloat(row.pending_amount),
          paymentStatus: row.payment_status,
          paymentMethod: row.payment_method,
          paymentDate: row.payment_date ? new Date(row.payment_date) : undefined,
          challanNumber: row.challan_number,
          createdAt: new Date(row.created_at),
          updatedAt: new Date(row.updated_at),
        }));
        setPayments(dbPayments);
      }
    } catch (error) {
      console.error('Error loading payments from database:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateDHC = (considerationAmount: number): number => {
    // DHC calculation: 5% of consideration amount
    return Math.round(considerationAmount * 0.05);
  };

  const generatePaymentId = (): string => {
    const count = payments.length + 1;
    return `PAY${count.toString().padStart(3, '0')}`;
  };

  const createPayment = async (data: Partial<Payment>): Promise<Payment> => {
    setLoading(true);
    try {
      if (isConnected) {
        // Create in database
        const dhcAmount = data.dhcAmount || calculateDHC(data.considerationAmount || 0);
        const totalAmount = (data.considerationAmount || 0) + dhcAmount;
        const paidAmount = data.paidAmount || 0;
        const pendingAmount = totalAmount - paidAmount;
        const paymentStatus = paidAmount === totalAmount ? 'completed' : 
                            paidAmount > 0 ? 'partial' : 'pending';

        const result = await databaseService.createPayment({
          documentId: data.documentId,
          agreementValue: data.agreementValue || 0,
          considerationAmount: data.considerationAmount || 0,
          dhcAmount,
          totalAmount,
          paidAmount,
          pendingAmount,
          paymentStatus,
          paymentMethod: data.paymentMethod,
          paymentDate: data.paymentDate,
          challanNumber: data.challanNumber,
        });

        if (result.success) {
          // Reload payments from database
          await loadPaymentsFromDatabase();
          return payments[payments.length - 1]; // Return the newly created payment
        } else {
          throw new Error(result.error || 'Failed to create payment');
        }
      } else {
        // Fallback to mock data
        const dhcAmount = data.dhcAmount || calculateDHC(data.considerationAmount || 0);
        const totalAmount = (data.considerationAmount || 0) + dhcAmount;
        
        const newPayment: Payment = {
          id: generatePaymentId(),
          documentId: data.documentId || '',
          agreementValue: data.agreementValue || 0,
          considerationAmount: data.considerationAmount || 0,
          dhcAmount,
          totalAmount,
          paidAmount: data.paidAmount || 0,
          pendingAmount: totalAmount - (data.paidAmount || 0),
          paymentStatus: data.paidAmount === totalAmount ? 'completed' : 
                        data.paidAmount && data.paidAmount > 0 ? 'partial' : 'pending',
          paymentMethod: data.paymentMethod,
          paymentDate: data.paymentDate,
          challanNumber: data.challanNumber,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };

        setPayments(prev => [...prev, newPayment]);
        return newPayment;
      }
    } finally {
      setLoading(false);
    }
  };

  const updatePayment = async (id: string, data: Partial<Payment>): Promise<Payment> => {
    setLoading(true);
    try {
      if (isConnected) {
        // Update in database
        const result = await databaseService.updatePayment(id, data);
        
        if (result.success) {
          // Reload payments from database
          await loadPaymentsFromDatabase();
          return payments.find(p => p.id === id)!;
        } else {
          throw new Error(result.error || 'Failed to update payment');
        }
      } else {
        // Fallback to mock data
        setPayments(prev => 
          prev.map(payment => {
            if (payment.id === id) {
              const updated = { ...payment, ...data, updatedAt: new Date() };
              // Recalculate amounts if needed
              if (data.considerationAmount || data.dhcAmount) {
                updated.totalAmount = updated.considerationAmount + updated.dhcAmount;
                updated.pendingAmount = updated.totalAmount - updated.paidAmount;
                updated.paymentStatus = updated.paidAmount === updated.totalAmount ? 'completed' : 
                                      updated.paidAmount > 0 ? 'partial' : 'pending';
              }
              return updated;
            }
            return payment;
          })
        );
        return payments.find(p => p.id === id)!;
      }
    } finally {
      setLoading(false);
    }
  };

  const deletePayment = async (id: string): Promise<void> => {
    setLoading(true);
    try {
      setPayments(prev => prev.filter(payment => payment.id !== id));
    } finally {
      setLoading(false);
    }
  };

  const getPayment = (id: string): Payment | undefined => {
    return payments.find(payment => payment.id === id);
  };

  const getPaymentsByDocument = (documentId: string): Payment[] => {
    return payments.filter(payment => payment.documentId === documentId);
  };

  const updatePaymentStatus = async (id: string, status: PaymentStatus): Promise<void> => {
    await updatePayment(id, { paymentStatus: status });
  };

  const value = {
    payments,
    loading,
    createPayment,
    updatePayment,
    deletePayment,
    getPayment,
    getPaymentsByDocument,
    updatePaymentStatus,
  };

  return <PaymentContext.Provider value={value}>{children}</PaymentContext.Provider>;
}