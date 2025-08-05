import React from 'react';
import { useState, createContext, useContext, ReactNode } from 'react';
import { Challan } from '../types';
import { databaseService } from '../services/databaseService';
import { useDatabase } from './useDatabase';

interface ChallanContextType {
  challans: Challan[];
  loading: boolean;
  createChallan: (data: Partial<Challan>) => Promise<Challan>;
  updateChallan: (id: string, data: Partial<Challan>) => Promise<Challan>;
  deleteChallan: (id: string) => Promise<void>;
  getChallan: (id: string) => Challan | undefined;
  getChallansByDocument: (documentId: string) => Challan[];
  submitChallan: (id: string) => Promise<void>;
  approveChallan: (id: string) => Promise<void>;
  rejectChallan: (id: string) => Promise<void>;
}

const ChallanContext = createContext<ChallanContextType | undefined>(undefined);

const mockChallans: Challan[] = [];

export function useChallans() {
  const context = useContext(ChallanContext);
  if (context === undefined) {
    throw new Error('useChallans must be used within a ChallanProvider');
  }
  return context;
}

export function ChallanProvider({ children }: { children: ReactNode }) {
  const [challans, setChallans] = useState<Challan[]>(mockChallans);
  const [loading, setLoading] = useState(false);
  const { isConnected } = useDatabase();

  // Load challans from database on mount
  React.useEffect(() => {
    if (isConnected) {
      loadChallansFromDatabase();
    }
  }, [isConnected]);

  const loadChallansFromDatabase = async () => {
    if (!isConnected) return;
    
    setLoading(true);
    try {
      const result = await databaseService.getChallans();
      if (result.success && result.data) {
        const dbChallans: Challan[] = result.data.map((row: any) => ({
          id: row.id.toString(),
          documentId: row.document_id.toString(),
          challanNumber: row.challan_number,
          amount: parseFloat(row.amount),
          filledBy: row.filled_by,
          filledAt: new Date(row.filled_at),
          status: row.status,
          notes: row.notes,
        }));
        setChallans(dbChallans);
      }
    } catch (error) {
      console.error('Error loading challans from database:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateChallanNumber = (): string => {
    const year = new Date().getFullYear();
    const count = challans.length + 1;
    return `CHALLAN/${year}/${count.toString().padStart(3, '0')}`;
  };

  const createChallan = async (data: Partial<Challan>): Promise<Challan> => {
    setLoading(true);
    try {
      if (isConnected) {
        // Create in database
        const challanNumber = data.challanNumber || generateChallanNumber();
        
        const result = await databaseService.createChallan({
          documentId: data.documentId,
          challanNumber,
          amount: data.amount || 0,
          filledBy: data.filledBy || 'Current User',
          status: 'draft',
          notes: data.notes,
        });

        if (result.success) {
          // Reload challans from database
          await loadChallansFromDatabase();
          return challans[challans.length - 1]; // Return the newly created challan
        } else {
          throw new Error(result.error || 'Failed to create challan');
        }
      } else {
        // Fallback to mock data
        const newChallan: Challan = {
          id: `CH${Date.now()}`,
          documentId: data.documentId || '',
          challanNumber: data.challanNumber || generateChallanNumber(),
          amount: data.amount || 0,
          filledBy: data.filledBy || 'Current User',
          filledAt: new Date(),
          status: 'draft',
          notes: data.notes,
          ...data,
        };

        setChallans(prev => [...prev, newChallan]);
        return newChallan;
      }
    } finally {
      setLoading(false);
    }
  };

  const updateChallan = async (id: string, data: Partial<Challan>): Promise<Challan> => {
    setLoading(true);
    try {
      if (isConnected) {
        // Update in database
        const result = await databaseService.updateChallan(id, data);
        
        if (result.success) {
          // Reload challans from database
          await loadChallansFromDatabase();
          return challans.find(c => c.id === id)!;
        } else {
          throw new Error(result.error || 'Failed to update challan');
        }
      } else {
        // Fallback to mock data
        setChallans(prev => 
          prev.map(challan => 
            challan.id === id ? { ...challan, ...data } : challan
          )
        );
        return challans.find(c => c.id === id)!;
      }
    } finally {
      setLoading(false);
    }
  };

  const deleteChallan = async (id: string): Promise<void> => {
    setLoading(true);
    try {
      setChallans(prev => prev.filter(challan => challan.id !== id));
    } finally {
      setLoading(false);
    }
  };

  const getChallan = (id: string): Challan | undefined => {
    return challans.find(challan => challan.id === id);
  };

  const getChallansByDocument = (documentId: string): Challan[] => {
    return challans.filter(challan => challan.documentId === documentId);
  };

  const submitChallan = async (id: string): Promise<void> => {
    setLoading(true);
    try {
      await updateChallan(id, { status: 'submitted' });
    } finally {
      setLoading(false);
    }
  };

  const approveChallan = async (id: string): Promise<void> => {
    setLoading(true);
    try {
      await updateChallan(id, { status: 'approved' });
    } finally {
      setLoading(false);
    }
  };

  const rejectChallan = async (id: string): Promise<void> => {
    setLoading(true);
    try {
      await updateChallan(id, { status: 'rejected' });
    } finally {
      setLoading(false);
    }
  };

  const value = {
    challans,
    loading,
    createChallan,
    updateChallan,
    deleteChallan,
    getChallan,
    getChallansByDocument,
    submitChallan,
    approveChallan,
    rejectChallan,
  };

  return <ChallanContext.Provider value={value}>{children}</ChallanContext.Provider>;
}