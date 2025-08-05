import React, { useState, useEffect } from 'react';
import { 
  Database, 
  Mail, 
  Download, 
  Save, 
  TestTube, 
  CheckCircle, 
  AlertCircle, 
  Settings as SettingsIcon,
  Key,
  Server,
  Globe,
  Lock,
  RefreshCw,
  Eye,
  EyeOff
} from 'lucide-react';
import { useDatabase } from '../hooks/useDatabase';
import { databaseService } from '../services/databaseService';

interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: string;
}

interface GmailConfig {
  clientId: string;
  apiKey: string;
}

interface ApiConfig {
  mysql: {
    enabled: boolean;
    config: DatabaseConfig;
  };
  gmail: {
    enabled: boolean;
    config: GmailConfig;
  };
}

export default function Settings() {
  const { isConnected, reconnect } = useDatabase();
  const [activeTab, setActiveTab] = useState<'database' | 'gmail' | 'general'>('database');
  const [showPassword, setShowPassword] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionResult, setConnectionResult] = useState<{ success: boolean; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<{ success: boolean; message: string } | null>(null);

  const [databaseConfig, setDatabaseConfig] = useState<DatabaseConfig>({
    host: '',
    port: 3306,
    database: '',
    username: '',
    password: '',
    ssl: 'preferred',
  });

  const [gmailConfig, setGmailConfig] = useState<GmailConfig>({
    clientId: '',
    apiKey: '',
  });

  const [apiSettings, setApiSettings] = useState<ApiConfig>({
    mysql: {
      enabled: false,
      config: databaseConfig,
    },
    gmail: {
      enabled: false,
      config: gmailConfig,
    },
  });

  // Load saved configuration on mount
  useEffect(() => {
    const savedConfig = localStorage.getItem('apiConfig');
    if (savedConfig) {
      try {
        const config = JSON.parse(savedConfig);
        setApiSettings(config);
        if (config.mysql?.config) {
          setDatabaseConfig(config.mysql.config);
        }
        if (config.gmail?.config) {
          setGmailConfig(config.gmail.config);
        }
      } catch (error) {
        console.error('Error loading saved config:', error);
      }
    }
  }, []);

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionResult(null);

    try {
      const testResult = await databaseService.testConnection();
      setConnectionResult({
        success: testResult,
        message: testResult 
          ? 'Database connection successful!' 
          : 'Connection failed. Please check your credentials.'
      });
    } catch (error) {
      setConnectionResult({
        success: false,
        message: error instanceof Error ? error.message : 'Connection test failed'
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    setSaveResult(null);

    try {
      const updatedConfig = {
        ...apiSettings,
        mysql: {
          ...apiSettings.mysql,
          config: databaseConfig,
        },
        gmail: {
          ...apiSettings.gmail,
          config: gmailConfig,
        },
      };

      localStorage.setItem('apiConfig', JSON.stringify(updatedConfig));
      setApiSettings(updatedConfig);

      // If MySQL is enabled, try to initialize the database
      if (updatedConfig.mysql.enabled) {
        const initialized = await databaseService.initialize();
        if (initialized) {
          // Initialize database tables
          await databaseService.initializeDatabase();
          await reconnect();
        }
      }

      setSaveResult({
        success: true,
        message: 'Settings saved successfully!'
      });
    } catch (error) {
      setSaveResult({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to save settings'
      });
    } finally {
      setSaving(false);
    }
  };

  const downloadSchema = () => {
    const currentDate = new Date().toISOString().split('T')[0];
    const schemaSQL = `-- Om Services Database Schema v2.2
-- Generated on: ${new Date().toLocaleString()}
-- Compatible with: MySQL 5.7+ / MariaDB 10.2+

-- =============================================================================
-- DATABASE SCHEMA FOR OM SERVICES ADMIN PANEL
-- =============================================================================

-- Create database (uncomment if needed)
-- CREATE DATABASE IF NOT EXISTS om_services_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE om_services_db;

-- =============================================================================
-- USERS AND AUTHENTICATION
-- =============================================================================

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  role ENUM('main_admin', 'staff_admin', 'challan_staff', 'field_collection_staff', 'data_entry_staff', 'document_delivery_staff') NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_login TIMESTAMP NULL,
  INDEX idx_email (email),
  INDEX idx_role (role),
  INDEX idx_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- User permissions table
CREATE TABLE IF NOT EXISTS user_permissions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  module VARCHAR(50) NOT NULL,
  action VARCHAR(50) NOT NULL,
  granted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_permission (user_id, module, action),
  INDEX idx_user_id (user_id),
  INDEX idx_module (module),
  INDEX idx_action (action),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- DOCUMENT MANAGEMENT
-- =============================================================================

-- Documents table
CREATE TABLE IF NOT EXISTS documents (
  id INT PRIMARY KEY AUTO_INCREMENT,
  document_number VARCHAR(100) UNIQUE NOT NULL,
  date DATE NOT NULL,
  coordinator VARCHAR(255) NOT NULL,
  project VARCHAR(255) NOT NULL,
  party_name VARCHAR(255) NOT NULL,
  specification TEXT,
  doc_no VARCHAR(100),
  document_type ENUM('agreement', 'lease_deed', 'sale_deed', 'mutation', 'partition_deed', 'gift_deed') NOT NULL,
  status ENUM('pending_collection', 'collected', 'data_entry_pending', 'data_entry_completed', 'registration_pending', 'registered', 'ready_for_delivery', 'delivered') DEFAULT 'pending_collection',
  stamp_duty DECIMAL(15,2) DEFAULT 0,
  registration_fees DECIMAL(15,2) DEFAULT 0,
  dhc DECIMAL(15,2) DEFAULT 0,
  sdr_amount_received DECIMAL(15,2) DEFAULT 0,
  om_services_fees DECIMAL(15,2) DEFAULT 0,
  amount_pending DECIMAL(15,2) DEFAULT 0,
  remarks TEXT,
  document_scan_copy_received BOOLEAN DEFAULT FALSE,
  document_delivery_done BOOLEAN DEFAULT FALSE,
  customer_name VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  customer_email VARCHAR(255),
  builder_name VARCHAR(255) NOT NULL,
  property_details TEXT NOT NULL,
  assigned_to VARCHAR(255),
  collection_date TIMESTAMP NULL,
  data_entry_date TIMESTAMP NULL,
  registration_date TIMESTAMP NULL,
  delivery_date TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_document_number (document_number),
  INDEX idx_date (date),
  INDEX idx_coordinator (coordinator),
  INDEX idx_project (project),
  INDEX idx_party_name (party_name),
  INDEX idx_customer_phone (customer_phone),
  INDEX idx_status (status),
  INDEX idx_document_type (document_type),
  INDEX idx_assigned_to (assigned_to),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Document files table
CREATE TABLE IF NOT EXISTS document_files (
  id INT PRIMARY KEY AUTO_INCREMENT,
  document_id INT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_type ENUM('scan', 'photo', 'document') NOT NULL,
  file_url VARCHAR(500) NOT NULL,
  uploaded_by VARCHAR(255) NOT NULL,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_document_id (document_id),
  INDEX idx_file_type (file_type),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- CUSTOMER AND BUILDER MANAGEMENT
-- =============================================================================

-- Customers table
CREATE TABLE IF NOT EXISTS customers (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(20) UNIQUE NOT NULL,
  email VARCHAR(255),
  address TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_phone (phone),
  INDEX idx_email (email),
  INDEX idx_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Builders table
CREATE TABLE IF NOT EXISTS builders (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  contact_person VARCHAR(255) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(255),
  address TEXT NOT NULL,
  registration_number VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_name (name),
  INDEX idx_phone (phone),
  INDEX idx_registration_number (registration_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- FINANCIAL MANAGEMENT
-- =============================================================================

-- Payments table
CREATE TABLE IF NOT EXISTS payments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  document_id INT NOT NULL,
  agreement_value DECIMAL(15,2) NOT NULL,
  consideration_amount DECIMAL(15,2) NOT NULL,
  dhc_amount DECIMAL(15,2) NOT NULL,
  total_amount DECIMAL(15,2) NOT NULL,
  paid_amount DECIMAL(15,2) DEFAULT 0,
  pending_amount DECIMAL(15,2) NOT NULL,
  payment_status ENUM('pending', 'partial', 'completed', 'refunded') DEFAULT 'pending',
  payment_method ENUM('cash', 'cheque', 'online', 'dd'),
  payment_date DATE,
  challan_number VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_document_id (document_id),
  INDEX idx_payment_status (payment_status),
  INDEX idx_challan_number (challan_number),
  INDEX idx_payment_date (payment_date),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Challans table
CREATE TABLE IF NOT EXISTS challans (
  id INT PRIMARY KEY AUTO_INCREMENT,
  document_id INT NOT NULL,
  challan_number VARCHAR(100) UNIQUE NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  filled_by VARCHAR(255) NOT NULL,
  filled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status ENUM('draft', 'submitted', 'approved', 'rejected') DEFAULT 'draft',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_challan_number (challan_number),
  INDEX idx_document_id (document_id),
  INDEX idx_status (status),
  INDEX idx_filled_by (filled_by),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- TASK MANAGEMENT
-- =============================================================================

-- Tasks table
CREATE TABLE IF NOT EXISTS tasks (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  type ENUM('document_collection', 'data_entry', 'document_delivery', 'challan_creation', 'payment_processing', 'customer_follow_up', 'document_verification', 'registration_follow_up', 'quality_check', 'custom') NOT NULL,
  priority ENUM('low', 'medium', 'high', 'urgent') DEFAULT 'medium',
  status ENUM('pending', 'in_progress', 'on_hold', 'completed', 'cancelled', 'overdue') DEFAULT 'pending',
  assigned_to VARCHAR(255) NOT NULL,
  assigned_by VARCHAR(255) NOT NULL,
  document_id INT,
  customer_id INT,
  builder_id INT,
  due_date TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  estimated_hours DECIMAL(4,2),
  actual_hours DECIMAL(4,2),
  tags JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_assigned_to (assigned_to),
  INDEX idx_status (status),
  INDEX idx_type (type),
  INDEX idx_priority (priority),
  INDEX idx_due_date (due_date),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  FOREIGN KEY (builder_id) REFERENCES builders(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Task comments table
CREATE TABLE IF NOT EXISTS task_comments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  task_id INT NOT NULL,
  content TEXT NOT NULL,
  author_id VARCHAR(255) NOT NULL,
  author_name VARCHAR(255) NOT NULL,
  is_internal BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_task_id (task_id),
  INDEX idx_author_id (author_id),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Task permissions table
CREATE TABLE IF NOT EXISTS task_permissions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id VARCHAR(255) NOT NULL,
  task_type ENUM('document_collection', 'data_entry', 'document_delivery', 'challan_creation', 'payment_processing', 'customer_follow_up', 'document_verification', 'registration_follow_up', 'quality_check', 'custom') NOT NULL,
  permissions JSON NOT NULL,
  restrictions JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_task_type (user_id, task_type),
  INDEX idx_user_id (user_id),
  INDEX idx_task_type (task_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- ATTENDANCE AND HR MANAGEMENT
-- =============================================================================

-- Attendance records table
CREATE TABLE IF NOT EXISTS attendance_records (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id VARCHAR(255) NOT NULL,
  user_name VARCHAR(255) NOT NULL,
  user_role VARCHAR(50) NOT NULL,
  date DATE NOT NULL,
  clock_in_time TIMESTAMP NULL,
  clock_out_time TIMESTAMP NULL,
  status ENUM('present', 'absent', 'late', 'half_day', 'on_leave', 'holiday', 'work_from_home') DEFAULT 'present',
  total_hours DECIMAL(4,2),
  break_time INT DEFAULT 60,
  overtime DECIMAL(4,2) DEFAULT 0,
  location VARCHAR(255),
  notes TEXT,
  approved_by VARCHAR(255),
  approved_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_date (user_id, date),
  INDEX idx_user_id (user_id),
  INDEX idx_date (date),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Leave requests table
CREATE TABLE IF NOT EXISTS leave_requests (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id VARCHAR(255) NOT NULL,
  user_name VARCHAR(255) NOT NULL,
  leave_type ENUM('sick_leave', 'casual_leave', 'annual_leave', 'maternity_leave', 'paternity_leave', 'emergency_leave') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days INT NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('pending', 'approved', 'rejected', 'cancelled') DEFAULT 'pending',
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  reviewed_by VARCHAR(255),
  reviewed_at TIMESTAMP NULL,
  review_comments TEXT,
  INDEX idx_user_id (user_id),
  INDEX idx_status (status),
  INDEX idx_start_date (start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SALARY MANAGEMENT
-- =============================================================================

-- Salary records table
CREATE TABLE IF NOT EXISTS salary_records (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id VARCHAR(255) NOT NULL,
  user_name VARCHAR(255) NOT NULL,
  user_role VARCHAR(50) NOT NULL,
  base_salary DECIMAL(10,2) NOT NULL,
  allowances JSON,
  deductions JSON,
  overtime JSON,
  bonus DECIMAL(10,2) DEFAULT 0,
  gross_salary DECIMAL(10,2) NOT NULL,
  net_salary DECIMAL(10,2) NOT NULL,
  pay_period_month INT NOT NULL,
  pay_period_year INT NOT NULL,
  pay_date DATE NOT NULL,
  status ENUM('draft', 'pending_approval', 'approved', 'paid', 'cancelled') DEFAULT 'draft',
  payment_method ENUM('bank_transfer', 'cash', 'cheque', 'upi') DEFAULT 'bank_transfer',
  bank_details JSON,
  notes TEXT,
  approved_by VARCHAR(255),
  approved_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_pay_period (pay_period_month, pay_period_year),
  INDEX idx_status (status),
  INDEX idx_pay_date (pay_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Staff salary configurations table
CREATE TABLE IF NOT EXISTS staff_salary_configs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id VARCHAR(255) NOT NULL,
  base_salary DECIMAL(10,2) NOT NULL,
  allowances JSON,
  deductions JSON,
  overtime_rate DECIMAL(6,2) DEFAULT 0,
  payment_method ENUM('bank_transfer', 'cash', 'cheque', 'upi') DEFAULT 'bank_transfer',
  bank_details JSON,
  is_active BOOLEAN DEFAULT TRUE,
  effective_from DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_active (is_active),
  INDEX idx_effective_from (effective_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- SYSTEM MANAGEMENT
-- =============================================================================

-- App settings table
CREATE TABLE IF NOT EXISTS app_settings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  setting_key VARCHAR(100) UNIQUE NOT NULL,
  setting_value JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_setting_key (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id VARCHAR(255) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('info', 'success', 'warning', 'error') DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  action_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_is_read (is_read),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Audit logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id VARCHAR(255) NOT NULL,
  user_name VARCHAR(255) NOT NULL,
  action VARCHAR(100) NOT NULL,
  table_name VARCHAR(50) NOT NULL,
  record_id VARCHAR(50),
  old_values JSON,
  new_values JSON,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_action (action),
  INDEX idx_table_name (table_name),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- DEFAULT DATA INSERTION
-- =============================================================================

-- Insert default admin user if not exists
INSERT IGNORE INTO users (email, name, role, password_hash, is_active, created_at) 
VALUES ('admin@omservices.com', 'Main Admin', 'main_admin', '$2b$10$password123_password123', 1, NOW());

-- Insert additional demo users
INSERT IGNORE INTO users (email, name, role, password_hash, is_active, created_at) 
VALUES 
('staff@omservices.com', 'Staff Admin', 'staff_admin', '$2b$10$password123_password123', 1, NOW()),
('challan@omservices.com', 'Challan Staff', 'challan_staff', '$2b$10$password123_password123', 1, NOW()),
('collector@omservices.com', 'Field Collector', 'field_collection_staff', '$2b$10$password123_password123', 1, NOW()),
('dataentry@omservices.com', 'Data Entry Staff', 'data_entry_staff', '$2b$10$password123_password123', 1, NOW()),
('delivery@omservices.com', 'Delivery Staff', 'document_delivery_staff', '$2b$10$password123_password123', 1, NOW());

-- =============================================================================
-- DEFAULT PERMISSIONS SETUP
-- =============================================================================

-- Get admin user ID for permissions
SET @admin_id = (SELECT id FROM users WHERE email = 'admin@omservices.com' LIMIT 1);
SET @staff_id = (SELECT id FROM users WHERE email = 'staff@omservices.com' LIMIT 1);
SET @challan_id = (SELECT id FROM users WHERE email = 'challan@omservices.com' LIMIT 1);

-- Insert default admin permissions if not exists
INSERT IGNORE INTO user_permissions (user_id, module, action, granted) VALUES
(@admin_id, 'documents', 'create', 1),
(@admin_id, 'documents', 'read', 1),
(@admin_id, 'documents', 'update', 1),
(@admin_id, 'documents', 'delete', 1),
(@admin_id, 'payments', 'create', 1),
(@admin_id, 'payments', 'read', 1),
(@admin_id, 'payments', 'update', 1),
(@admin_id, 'payments', 'delete', 1),
(@admin_id, 'challans', 'create', 1),
(@admin_id, 'challans', 'read', 1),
(@admin_id, 'challans', 'update', 1),
(@admin_id, 'challans', 'approve', 1),
(@admin_id, 'customers', 'create', 1),
(@admin_id, 'customers', 'read', 1),
(@admin_id, 'customers', 'update', 1),
(@admin_id, 'customers', 'delete', 1),
(@admin_id, 'builders', 'create', 1),
(@admin_id, 'builders', 'read', 1),
(@admin_id, 'builders', 'update', 1),
(@admin_id, 'builders', 'delete', 1),
(@admin_id, 'users', 'create', 1),
(@admin_id, 'users', 'read', 1),
(@admin_id, 'users', 'update', 1),
(@admin_id, 'users', 'delete', 1),
(@admin_id, 'salary', 'read', 1),
(@admin_id, 'salary', 'manage', 1);

-- Insert default staff admin permissions
INSERT IGNORE INTO user_permissions (user_id, module, action, granted) VALUES
(@staff_id, 'documents', 'create', 1),
(@staff_id, 'documents', 'read', 1),
(@staff_id, 'documents', 'update', 1),
(@staff_id, 'payments', 'create', 1),
(@staff_id, 'payments', 'read', 1),
(@staff_id, 'payments', 'update', 1),
(@staff_id, 'challans', 'read', 1),
(@staff_id, 'customers', 'create', 1),
(@staff_id, 'customers', 'read', 1),
(@staff_id, 'customers', 'update', 1),
(@staff_id, 'builders', 'create', 1),
(@staff_id, 'builders', 'read', 1),
(@staff_id, 'builders', 'update', 1),
(@staff_id, 'users', 'create', 1),
(@staff_id, 'users', 'read', 1),
(@staff_id, 'users', 'update', 1);

-- Insert default challan staff permissions
INSERT IGNORE INTO user_permissions (user_id, module, action, granted) VALUES
(@challan_id, 'documents', 'read', 1),
(@challan_id, 'challans', 'create', 1),
(@challan_id, 'challans', 'read', 1),
(@challan_id, 'challans', 'update', 1),
(@challan_id, 'payments', 'read', 1);

-- =============================================================================
-- PERFORMANCE OPTIMIZATION
-- =============================================================================

-- Optimize tables for better performance
OPTIMIZE TABLE users;
OPTIMIZE TABLE documents;
OPTIMIZE TABLE payments;
OPTIMIZE TABLE challans;
OPTIMIZE TABLE tasks;
OPTIMIZE TABLE attendance_records;

-- =============================================================================
-- SCHEMA INFORMATION
-- =============================================================================

-- Insert schema version information
INSERT INTO app_settings (setting_key, setting_value) 
VALUES ('schema_version', '"2.3"')
ON DUPLICATE KEY UPDATE setting_value = '"2.3"', updated_at = NOW();

INSERT INTO app_settings (setting_key, setting_value) 
VALUES ('schema_updated_at', CONCAT('"', NOW(), '"'))
ON DUPLICATE KEY UPDATE setting_value = CONCAT('"', NOW(), '"'), updated_at = NOW();

-- =============================================================================
-- END OF SCHEMA
-- =============================================================================

-- Schema successfully created!
-- Default login credentials:
-- Email: admin@omservices.com
-- Password: password123
`;

    const blob = new Blob([schemaSQL], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `om-services-schema-v2.2-${currentDate}.sql`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600 mt-1">Configure system settings and integrations</p>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            <button
              onClick={() => setActiveTab('database')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'database'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Database className="w-4 h-4 inline mr-2" />
              MySQL Database
            </button>
            <button
              onClick={() => setActiveTab('gmail')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'gmail'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Mail className="w-4 h-4 inline mr-2" />
              Gmail API
            </button>
            <button
              onClick={() => setActiveTab('general')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'general'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <SettingsIcon className="w-4 h-4 inline mr-2" />
              General
            </button>
          </nav>
        </div>

        <div className="p-6">
          {/* Database Configuration */}
          {activeTab === 'database' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-medium text-gray-900">MySQL Database Configuration</h3>
                  <p className="text-sm text-gray-600 mt-1">
                    Configure your MySQL database connection for data persistence
                  </p>
                </div>
                <div className="flex items-center space-x-3">
                  <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm ${
                    isConnected 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-red-100 text-red-800'
                  }`}>
                    <div className={`w-2 h-2 rounded-full ${
                      isConnected ? 'bg-green-500' : 'bg-red-500'
                    }`}></div>
                    <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
                  </div>
                  <button
                    onClick={downloadSchema}
                    className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg flex items-center transition-colors"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download Schema v2.2
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      <Server className="w-4 h-4 inline mr-1" />
                      Host
                    </label>
                    <input
                      type="text"
                      value={databaseConfig.host}
                      onChange={(e) => setDatabaseConfig({...databaseConfig, host: e.target.value})}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="localhost or your MySQL host"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      <Globe className="w-4 h-4 inline mr-1" />
                      Port
                    </label>
                    <input
                      type="number"
                      value={databaseConfig.port}
                      onChange={(e) => setDatabaseConfig({...databaseConfig, port: parseInt(e.target.value) || 3306})}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="3306"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      <Database className="w-4 h-4 inline mr-1" />
                      Database Name
                    </label>
                    <input
                      type="text"
                      value={databaseConfig.database}
                      onChange={(e) => setDatabaseConfig({...databaseConfig, database: e.target.value})}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="om_services_db"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Username
                    </label>
                    <input
                      type="text"
                      value={databaseConfig.username}
                      onChange={(e) => setDatabaseConfig({...databaseConfig, username: e.target.value})}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Database username"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      <Lock className="w-4 h-4 inline mr-1" />
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={databaseConfig.password}
                        onChange={(e) => setDatabaseConfig({...databaseConfig, password: e.target.value})}
                        className="w-full p-3 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="Database password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      SSL Mode
                    </label>
                    <select
                      value={databaseConfig.ssl}
                      onChange={(e) => setDatabaseConfig({...databaseConfig, ssl: e.target.value})}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="disabled">Disabled</option>
                      <option value="preferred">Preferred</option>
                      <option value="required">Required</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Connection Test Results */}
              {connectionResult && (
                <div className={`p-4 rounded-lg border ${
                  connectionResult.success 
                    ? 'bg-green-50 border-green-200' 
                    : 'bg-red-50 border-red-200'
                }`}>
                  <div className="flex items-center space-x-2">
                    {connectionResult.success ? (
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-red-600" />
                    )}
                    <span className={`font-medium ${
                      connectionResult.success ? 'text-green-800' : 'text-red-800'
                    }`}>
                      {connectionResult.message}
                    </span>
                  </div>
                </div>
              )}

              {/* Save Results */}
              {saveResult && (
                <div className={`p-4 rounded-lg border ${
                  saveResult.success 
                    ? 'bg-green-50 border-green-200' 
                    : 'bg-red-50 border-red-200'
                }`}>
                  <div className="flex items-center space-x-2">
                    {saveResult.success ? (
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-red-600" />
                    )}
                    <span className={`font-medium ${
                      saveResult.success ? 'text-green-800' : 'text-red-800'
                    }`}>
                      {saveResult.message}
                    </span>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center space-x-4 pt-4 border-t border-gray-200">
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={apiSettings.mysql.enabled}
                    onChange={(e) => setApiSettings({
                      ...apiSettings,
                      mysql: { ...apiSettings.mysql, enabled: e.target.checked }
                    })}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Enable MySQL Database</span>
                </label>

                <button
                  onClick={handleTestConnection}
                  disabled={testingConnection}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-4 py-2 rounded-lg flex items-center transition-colors"
                >
                  {testingConnection ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    <>
                      <TestTube className="w-4 h-4 mr-2" />
                      Test Connection
                    </>
                  )}
                </button>

                <button
                  onClick={handleSaveSettings}
                  disabled={saving}
                  className="bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white px-4 py-2 rounded-lg flex items-center transition-colors"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save Settings
                    </>
                  )}
                </button>
              </div>

              {/* Database Setup Instructions */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                <h4 className="text-lg font-medium text-blue-900 mb-3">Database Setup Instructions</h4>
                <div className="space-y-3 text-sm text-blue-800">
                  <div>
                    <h5 className="font-medium">1. For Your Hosting Service:</h5>
                    <div className="ml-4 space-y-1">
                      <p>• Host: localhost (or your hosting provider's MySQL host)</p>
                      <p>• Port: 3306</p>
                      <p>• Database: u587606256_om_services_db</p>
                      <p>• Username: u587606256_omservices</p>
                      <p>• Password: u587606256_Omservices@121</p>
                      <p>• SSL Mode: preferred</p>
                    </div>
                  </div>
                  <div>
                    <h5 className="font-medium">2. After Configuration:</h5>
                    <div className="ml-4 space-y-1">
                      <p>• Click "Test Connection" to verify settings</p>
                      <p>• Enable MySQL Database checkbox</p>
                      <p>• Click "Save Settings" to apply</p>
                      <p>• Tables will be created automatically</p>
                      <p>• Default admin user will be created</p>
                    </div>
                  </div>
                  <div>
                    <h5 className="font-medium">3. Schema v2.2 Updates:</h5>
                    <div className="ml-4 space-y-1">
                      <p>• Fixed JSON parsing issues</p>
                      <p>• Enhanced permission management</p>
                      <p>• Better error handling</p>
                      <p>• Improved database queries</p>
                      <p>• Added performance optimizations</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Gmail Configuration */}
          {activeTab === 'gmail' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900">Gmail API Configuration</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Configure Gmail API for inbox integration
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Key className="w-4 h-4 inline mr-1" />
                    Google Client ID
                  </label>
                  <input
                    type="text"
                    value={gmailConfig.clientId}
                    onChange={(e) => setGmailConfig({...gmailConfig, clientId: e.target.value})}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Your Google OAuth Client ID"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Key className="w-4 h-4 inline mr-1" />
                    Google API Key
                  </label>
                  <input
                    type="text"
                    value={gmailConfig.apiKey}
                    onChange={(e) => setGmailConfig({...gmailConfig, apiKey: e.target.value})}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Your Google API Key"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-4 pt-4 border-t border-gray-200">
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={apiSettings.gmail.enabled}
                    onChange={(e) => setApiSettings({
                      ...apiSettings,
                      gmail: { ...apiSettings.gmail, enabled: e.target.checked }
                    })}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Enable Gmail Integration</span>
                </label>

                <button
                  onClick={handleSaveSettings}
                  disabled={saving}
                  className="bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white px-4 py-2 rounded-lg flex items-center transition-colors"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save Settings
                    </>
                  )}
                </button>
              </div>

              {/* Gmail Setup Instructions */}
              <div className="bg-red-50 border border-red-200 rounded-lg p-6">
                <h4 className="text-lg font-medium text-red-900 mb-3">Gmail API Setup Instructions</h4>
                <div className="space-y-3 text-sm text-red-800">
                  <div>
                    <h5 className="font-medium">1. Google Cloud Console Setup:</h5>
                    <div className="ml-4 space-y-1">
                      <p>• Go to Google Cloud Console</p>
                      <p>• Create a new project or select existing</p>
                      <p>• Enable Gmail API</p>
                    </div>
                  </div>
                  <div>
                    <h5 className="font-medium">2. Create Credentials:</h5>
                    <div className="ml-4 space-y-1">
                      <p>• Create OAuth 2.0 Client ID</p>
                      <p>• Add authorized origins: https://steady-fox-62653e.netlify.app</p>
                      <p>• Create API Key and restrict to Gmail API</p>
                    </div>
                  </div>
                  <div>
                    <h5 className="font-medium">3. Configuration:</h5>
                    <div className="ml-4 space-y-1">
                      <p>• Copy Client ID and API Key to the fields above</p>
                      <p>• Enable Gmail Integration</p>
                      <p>• Save Settings</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* General Settings */}
          {activeTab === 'general' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900">General Settings</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Configure general application settings
                </p>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
                <h4 className="text-lg font-medium text-gray-900 mb-3">Application Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Application Name:</span>
                    <span className="ml-2 font-medium">Om Services Admin Panel</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Version:</span>
                    <span className="ml-2 font-medium">2.2.0</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Database Schema:</span>
                    <span className="ml-2 font-medium">v2.2</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Last Updated:</span>
                    <span className="ml-2 font-medium">{new Date().toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}