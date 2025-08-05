import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { User, UserRole, Permission } from '../types';
import { databaseService } from '../services/databaseService';
import { useDatabase } from './useDatabase';

interface UserContextType {
  users: User[];
  loading: boolean;
  createUser: (data: Partial<User> & { password: string }) => Promise<User>;
  updateUser: (id: string, data: Partial<User>) => Promise<User>;
  deleteUser: (id: string) => Promise<void>;
  getUser: (id: string) => User | undefined;
  updateUserPermissions: (id: string, permissions: Permission[]) => Promise<void>;
  toggleUserStatus: (id: string) => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

const mockUsers: User[] = [
  {
    id: '1',
    email: 'admin@omservices.com',
    name: 'Main Admin',
    role: 'main_admin',
    permissions: [],
    isActive: true,
    createdAt: new Date(2024, 0, 1),
    lastLogin: new Date(2024, 10, 15, 10, 30),
  },
  {
    id: '2',
    email: 'staff@omservices.com',
    name: 'Staff Admin',
    role: 'staff_admin',
    permissions: [
      { id: '1', module: 'documents', action: 'create', granted: true },
      { id: '2', module: 'documents', action: 'read', granted: true },
      { id: '3', module: 'documents', action: 'update', granted: true },
      { id: '4', module: 'payments', action: 'read', granted: true },
      { id: '5', module: 'users', action: 'create', granted: true },
      { id: '6', module: 'users', action: 'read', granted: true },
    ],
    isActive: true,
    createdAt: new Date(2024, 1, 15),
    lastLogin: new Date(2024, 10, 14, 16, 45),
  },
  {
    id: '3',
    email: 'challan@omservices.com',
    name: 'Challan Staff',
    role: 'challan_staff',
    permissions: [
      { id: '7', module: 'documents', action: 'read', granted: true },
      { id: '8', module: 'challans', action: 'create', granted: true },
      { id: '9', module: 'challans', action: 'update', granted: true },
      { id: '10', module: 'payments', action: 'read', granted: true },
    ],
    isActive: true,
    createdAt: new Date(2024, 2, 1),
    lastLogin: new Date(2024, 10, 15, 9, 15),
  },
  {
    id: '4',
    email: 'collector@omservices.com',
    name: 'Field Collector',
    role: 'field_collection_staff',
    permissions: [
      { id: '11', module: 'documents', action: 'read', granted: true },
      { id: '12', module: 'documents', action: 'update', granted: true },
    ],
    isActive: true,
    createdAt: new Date(2024, 3, 10),
    lastLogin: new Date(2024, 10, 13, 14, 20),
  },
  {
    id: '5',
    email: 'dataentry@omservices.com',
    name: 'Data Entry Staff',
    role: 'data_entry_staff',
    permissions: [
      { id: '13', module: 'documents', action: 'read', granted: true },
      { id: '14', module: 'documents', action: 'update', granted: true },
    ],
    isActive: false,
    createdAt: new Date(2024, 4, 5),
    lastLogin: new Date(2024, 9, 20, 11, 30),
  },
  {
    id: '6',
    email: 'delivery@omservices.com',
    name: 'Delivery Staff',
    role: 'document_delivery_staff',
    permissions: [
      { id: '15', module: 'documents', action: 'read', granted: true },
      { id: '16', module: 'documents', action: 'update', granted: true },
    ],
    isActive: true,
    createdAt: new Date(2024, 5, 20),
    lastLogin: new Date(2024, 10, 12, 8, 45),
  },
];

export function useUsers() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUsers must be used within a UserProvider');
  }
  return context;
}

export function UserProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>(mockUsers);
  const [loading, setLoading] = useState(false);
  const { isConnected } = useDatabase();

  // Load users from database on mount
  useEffect(() => {
    if (isConnected) {
      loadUsersWithPermissions();
    }
  }, [isConnected]);

  const loadUsersFromDatabase = async () => {
    if (!isConnected) return;
    
    setLoading(true);
    try {
      const result = await databaseService.getUsersWithPermissions();
      if (result.success && result.data) {
        const dbUsers: User[] = result.data.map((row: any) => {
          let permissions = [];
          try {
            if (row.permissions) {
              if (typeof row.permissions === 'string') {
                permissions = JSON.parse(row.permissions);
              } else if (Array.isArray(row.permissions)) {
                permissions = row.permissions;
              }
            }
          } catch (error) {
            console.error('Error parsing permissions for user:', row.id, error);
            permissions = [];
          }
          
          return {
            id: row.id.toString(),
            email: row.email,
            name: row.name,
            role: row.role,
            permissions,
            isActive: Boolean(row.isActive || row.is_active),
            createdAt: new Date(row.createdAt || row.created_at),
            lastLogin: row.lastLogin || row.last_login ? new Date(row.lastLogin || row.last_login) : undefined,
          };
        });
        setUsers(dbUsers);
      }
    } catch (error) {
      console.error('Error loading users from database:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateUserId = (): string => {
    const count = users.length + 1;
    return count.toString();
  };

  const createUser = async (data: Partial<User> & { password: string }): Promise<User> => {
    setLoading(true);
    try {
      if (isConnected) {
        // Create in database
        const result = await databaseService.createUser({
          email: data.email || '',
          name: data.name || '',
          role: data.role || 'staff_admin',
          password: data.password,
          isActive: data.isActive !== undefined ? data.isActive : true,
        });

        if (result.success) {
          // Reload users from database
          await loadUsersFromDatabase();
          // Find the newly created user by email
          const newUser = users.find(u => u.email === data.email);
          if (newUser) {
            return newUser;
          } else {
            throw new Error('Failed to retrieve created user');
          }
        } else {
          throw new Error(result.error || 'Failed to create user');
        }
      } else {
        // Fallback to mock data
        await new Promise(resolve => setTimeout(resolve, 1000));

        const mockUser: User = {
          id: generateUserId(),
          email: data.email || '',
          name: data.name || '',
          role: data.role || 'staff_admin',
          permissions: data.permissions || [],
          isActive: data.isActive !== undefined ? data.isActive : true,
          createdAt: new Date(),
          ...data,
        };

        setUsers(prev => [...prev, mockUser]);
        
        // Store created users in localStorage for authentication
        const storedUsers = localStorage.getItem('om-services-users');
        const existingUsers = storedUsers ? JSON.parse(storedUsers) : [];
        const updatedUsers = [...existingUsers, mockUser];
        localStorage.setItem('om-services-users', JSON.stringify(updatedUsers));
        
        // Trigger event to update auth context
        window.dispatchEvent(new CustomEvent('usersUpdated'));
        
        return mockUser;
      }
    } finally {
      setLoading(false);
    }
  };

  const updateUser = async (id: string, data: Partial<User>): Promise<User> => {
    setLoading(true);
    try {
      if (isConnected) {
        // Update in database
        const result = await databaseService.updateUser(id, data);
        
        if (result.success) {
          // Reload users from database
          await loadUsersFromDatabase();
          return users.find(u => u.id === id)!;
        } else {
          throw new Error(result.error || 'Failed to update user');
        }
      } else {
        // Fallback to mock data
        await new Promise(resolve => setTimeout(resolve, 800));

        setUsers(prev => 
          prev.map(user => 
            user.id === id ? { ...user, ...data } : user
          )
        );
        return users.find(u => u.id === id)!;
      }
    } finally {
      setLoading(false);
    }
  };

  const deleteUser = async (id: string): Promise<void> => {
    setLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 500));

      setUsers(prev => prev.filter(user => user.id !== id));
    } finally {
      setLoading(false);
    }
  };

  const getUser = (id: string): User | undefined => {
    return users.find(user => user.id === id);
  };

  const updateUserPermissions = async (id: string, permissions: Permission[]): Promise<void> => {
    if (!id || !permissions) {
      console.error('Invalid parameters for updating permissions:', { id, permissions });
      throw new Error('Invalid parameters for updating permissions');
    }
    
    setLoading(true);
    try {
      if (isConnected) {
        console.log('Updating permissions for user:', id, permissions);
        
        // Save permissions to database
        const result = await databaseService.updateUserPermissions(id, permissions);
        if (result.success) {
          console.log('Permissions updated successfully in database');
          // Reload users to get updated permissions
          await loadUsersWithPermissions();
        } else {
          console.error('Database update failed:', result.error);
          throw new Error(result.error || 'Failed to update permissions');
        }
      } else {
        console.log('Using mock data for permissions update');
        // Fallback to mock data
        setUsers(prev => 
          prev.map(user => 
            user.id === id ? { ...user, permissions } : user
          )
        );
      }
    } catch (error) {
      console.error('Error in updateUserPermissions:', error);
      throw new Error(error instanceof Error ? error.message : 'Failed to update permissions');
    } finally {
      setLoading(false);
    }
  };

  const loadUsersWithPermissions = async () => {
    if (!isConnected) return;
    
    setLoading(true);
    try {
      const result = await databaseService.getUsersWithPermissions();
      if (result.success && result.data) {
        const dbUsers: User[] = result.data.map((row: any) => {
          let permissions = [];
          try {
            // Handle permissions parsing safely
            if (row.permissions) {
              if (typeof row.permissions === 'string') {
                permissions = JSON.parse(row.permissions);
              } else if (Array.isArray(row.permissions)) {
                permissions = row.permissions;
              }
            }
          } catch (error) {
            console.error('Error parsing permissions for user:', row.id, error);
            permissions = [];
          }
          
          return {
            id: row.id.toString(),
            email: row.email,
            name: row.name,
            role: row.role,
            permissions,
            isActive: Boolean(row.isActive || row.is_active),
            createdAt: new Date(row.createdAt || row.created_at),
            lastLogin: row.lastLogin || row.last_login ? new Date(row.lastLogin || row.last_login) : undefined,
          };
        });
        setUsers(dbUsers);
      }
    } catch (error) {
      console.error('Error updating user permissions:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }
  const toggleUserStatus = async (id: string): Promise<void> => {
    const user = getUser(id);
    if (user) {
      await updateUser(id, { isActive: !user.isActive });
    }
  };

  const value = {
    users,
    loading,
    createUser,
    updateUser,
    deleteUser,
    getUser,
    updateUserPermissions,
    toggleUserStatus,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}