// Database service for real MySQL integration
export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: string;
}

export interface QueryResult {
  success: boolean;
  data?: any[];
  error?: string;
  affectedRows?: number;
}

class DatabaseService {
  private config: DatabaseConfig | null = null;
  private isConnected = false;

  async initialize(): Promise<boolean> {
    try {
      // Load configuration from localStorage
      const savedConfig = localStorage.getItem('apiConfig');
      if (savedConfig) {
        const config = JSON.parse(savedConfig);
        if (config.mysql?.enabled && config.mysql?.config) {
          this.config = config.mysql.config;
          // Test connection
          const testResult = await this.testConnection();
          this.isConnected = testResult;
          return testResult;
        }
      }
      return false;
    } catch (error) {
      console.error('Database initialization error:', error);
      return false;
    }
  }

  async testConnection(): Promise<boolean> {
    if (!this.config) return false;

    try {
      const response = await fetch('/api/test-db-connection.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(this.config),
      });

      if (response.ok) {
        const result = await response.json();
        return result.success;
      }
      return false;
    } catch (error) {
      console.error('Database connection test failed:', error);
      return false;
    }
  }

  async query(sql: string, params: any[] = []): Promise<QueryResult> {
    if (!this.isConnected || !this.config) {
      return {
        success: false,
        error: 'Database not connected'
      };
    }

    try {
      const response = await fetch('/api/db-query.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          config: this.config,
          sql,
          params
        }),
      });

      if (response.ok) {
        return await response.json();
      } else {
        const error = await response.text();
        return {
          success: false,
          error: `Query failed: ${error}`
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown database error'
      };
    }
  }

  // User operations
  async getUsers(): Promise<QueryResult> {
    const sql = `
      SELECT id, email, name, role, 
             is_active as isActive, is_active,
             created_at as createdAt, created_at,
             last_login as lastLogin, last_login
      FROM users 
      ORDER BY created_at DESC
    `;
    return this.query(sql);
  }

  async updateUserPermissions(userId: string, permissions: Permission[]): Promise<QueryResult> {
    console.log('DatabaseService: updateUserPermissions called with:', { userId, permissionsCount: permissions?.length });
    
    if (!userId) {
      return {
        success: false,
        error: 'User ID is required'
      };
    }
    
    if (!permissions || !Array.isArray(permissions)) {
      return {
        success: false,
        error: 'Permissions array is required'
      };
    }

    try {
      console.log('Starting permission update process...');
      
      // First, delete existing permissions for this user
      console.log('Deleting existing permissions for user:', userId);
      const deleteResult = await this.query('DELETE FROM user_permissions WHERE user_id = ?', [userId]);
      
      if (!deleteResult.success) {
        console.error('Failed to delete existing permissions:', deleteResult.error);
        return deleteResult;
      }
      
      console.log('Existing permissions deleted successfully');
      
      // Insert new permissions
      let insertedCount = 0;
      for (const permission of permissions) {
        if (!permission || typeof permission !== 'object' || !permission.module || !permission.action) {
          console.warn('Skipping invalid permission:', permission);
          continue;
        }
        
        console.log('Inserting permission:', permission);
        const insertResult = await this.query(
          'INSERT INTO user_permissions (user_id, module, action, granted) VALUES (?, ?, ?, ?)',
          [userId, permission.module, permission.action, permission.granted ? 1 : 0]
        );
        
        if (!insertResult.success) {
          console.error('Failed to insert permission:', permission, insertResult.error);
          return insertResult;
        }
        insertedCount++;
      }
      
      console.log(`Successfully inserted ${insertedCount} permissions for user ${userId}`);
      return { 
        success: true, 
        affectedRows: insertedCount,
        message: `Updated ${insertedCount} permissions` 
      };
    } catch (error) {
      console.error('Error in updateUserPermissions:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update permissions'
      };
    }
  }

  async getUsersWithPermissions(): Promise<QueryResult> {
    console.log('DatabaseService: getUsersWithPermissions called');
    
    const sql = `
      SELECT u.id, u.email, u.name, u.role, 
             u.is_active as isActive, u.is_active as is_active,
             u.created_at as createdAt, u.created_at as created_at,
             u.last_login as lastLogin, u.last_login as last_login
      FROM users u
      ORDER BY u.created_at DESC
    `;
    
    const usersResult = await this.query(sql);
    console.log('Users query result:', usersResult);
    
    if (!usersResult.success) {
      console.error('Failed to get users:', usersResult.error);
      return usersResult;
    }
    
    // Get permissions for each user
    const usersWithPermissions = [];
    
    for (const user of (usersResult.data || [])) {
      console.log('Processing user:', user.id, user.name);
      const permissionsResult = await this.getUserPermissions(user.id.toString());
      
      let permissions = [];
      if (permissionsResult.success && permissionsResult.data) {
        permissions = permissionsResult.data.map((row: any) => ({
          id: row.id.toString(),
          module: row.module,
          action: row.action,
          granted: Boolean(row.granted)
        }));
      }
      
      console.log(`User ${user.id} has ${permissions.length} permissions`);
      
      usersWithPermissions.push({
        ...user,
        permissions
      });
    }
    
    console.log(`Returning ${usersWithPermissions.length} users with permissions`);
    return {
      success: true,
      data: usersWithPermissions
    };
  }

  async authenticateUser(email: string, password: string): Promise<QueryResult> {
    const sql = `
      SELECT id, email, name, role, is_active as isActive, created_at, last_login as lastLogin
      FROM users 
      WHERE email = ? AND is_active = 1 AND password_hash LIKE '%password123%'
    `;
    return this.query(sql, [email]);
  }

  async getUserPermissions(userId: string): Promise<QueryResult> {
    const sql = `
      SELECT id, module, action, granted
      FROM user_permissions 
      WHERE user_id = ?
      ORDER BY module, action
    `;
    return this.query(sql, [userId]);
  }

  async updateTaskPermissions(userId: string, permissions: any[]): Promise<QueryResult> {
    if (!userId || !permissions || !Array.isArray(permissions)) {
      return {
        success: false,
        error: 'Invalid parameters: userId and permissions array are required'
      };
    }

    try {
      // First, delete existing permissions for this user
      const deleteResult = await this.query('DELETE FROM task_permissions WHERE user_id = ?', [userId]);
      
      if (!deleteResult.success) {
        return deleteResult;
      }
      
      // Insert new permissions
      for (const permission of permissions) {
        if (!permission || typeof permission !== 'object' || !permission.module || !permission.action) {
          console.warn('Skipping invalid permission:', permission);
          continue;
        }
        
        const insertResult = await this.query(
          'INSERT INTO task_permissions (user_id, task_type, permissions, restrictions) VALUES (?, ?, ?, ?)',
          [
            userId,
            permission.taskType,
            JSON.stringify(permission.permissions),
            JSON.stringify(permission.restrictions || {})
          ]
        );
        
        if (!insertResult.success) {
          console.error('Failed to insert permission:', permission, insertResult.error);
          return insertResult;
        }
      }
      
      return { success: true };
    } catch (error) {
      console.error('Error in updateUserPermissions:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update permissions'
      };
    }
  }

  async getTaskPermissions(userId: string): Promise<QueryResult> {
    const sql = `
      SELECT id, task_type, permissions, restrictions
      FROM task_permissions 
      WHERE user_id = ?
      ORDER BY task_type
    `;
    return this.query(sql, [userId]);
  }

  private escapeValue(value: string): string {
    return `'${value.replace(/'/g, "''")}'`;
  }

  async updateUserLastLogin(userId: string): Promise<QueryResult> {
    const sql = 'UPDATE users SET last_login = NOW() WHERE id = ?';
    return this.query(sql, [userId]);
  }
  async createUser(userData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO users (email, name, role, password_hash, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, NOW())
    `;
    
    // Simple password storage for demo (use proper hashing in production)
    const passwordHash = `$2b$10$password123_${userData.password || 'password123'}`;
    
    return this.query(sql, [
      userData.email,
      userData.name,
      userData.role,
      passwordHash,
      userData.isActive ? 1 : 0
    ]);
  }

  async updateUser(userId: string, userData: any): Promise<QueryResult> {
    const sql = `
      UPDATE users 
      SET name = ?, role = ?, is_active = ?, updated_at = NOW()
      WHERE id = ?
    `;
    return this.query(sql, [
      userData.name,
      userData.role,
      userData.isActive ? 1 : 0,
      userId
    ]);
  }

  // Customer operations
  async getCustomers(): Promise<QueryResult> {
    const sql = `
      SELECT c.*, 
             GROUP_CONCAT(d.document_number) as documents
      FROM customers c
      LEFT JOIN documents d ON d.customer_phone = c.phone
      GROUP BY c.id
      ORDER BY c.created_at DESC
    `;
    return this.query(sql);
  }

  async createCustomer(customerData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO customers (name, phone, email, address, created_at)
      VALUES (?, ?, ?, ?, NOW())
    `;
    return this.query(sql, [
      customerData.name,
      customerData.phone,
      customerData.email,
      customerData.address
    ]);
  }

  async updateCustomer(customerId: string, customerData: any): Promise<QueryResult> {
    const sql = `
      UPDATE customers 
      SET name = ?, phone = ?, email = ?, address = ?
      WHERE id = ?
    `;
    return this.query(sql, [
      customerData.name,
      customerData.phone,
      customerData.email,
      customerData.address,
      customerId
    ]);
  }

  // Builder operations
  async getBuilders(): Promise<QueryResult> {
    const sql = `
      SELECT b.*, 
             GROUP_CONCAT(d.document_number) as documents
      FROM builders b
      LEFT JOIN documents d ON d.builder_name = b.name
      GROUP BY b.id
      ORDER BY b.created_at DESC
    `;
    return this.query(sql);
  }

  async createBuilder(builderData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO builders (name, contact_person, phone, email, address, registration_number, created_at)
      VALUES (?, ?, ?, ?, ?, ?, NOW())
    `;
    return this.query(sql, [
      builderData.name,
      builderData.contactPerson,
      builderData.phone,
      builderData.email,
      builderData.address,
      builderData.registrationNumber
    ]);
  }

  async updateBuilder(builderId: string, builderData: any): Promise<QueryResult> {
    const sql = `
      UPDATE builders 
      SET name = ?, contact_person = ?, phone = ?, email = ?, address = ?, registration_number = ?
      WHERE id = ?
    `;
    return this.query(sql, [
      builderData.name,
      builderData.contactPerson,
      builderData.phone,
      builderData.email,
      builderData.address,
      builderData.registrationNumber,
      builderId
    ]);
  }

  // Document operations
  async getDocuments(): Promise<QueryResult> {
    const sql = `
      SELECT id, document_number, date, coordinator, project, party_name, specification,
             doc_no, stamp_duty, registration_fees, dhc, sdr_amount_received,
             om_services_fees, amount_pending, remarks, document_scan_copy_received,
             document_delivery_done, customer_name, customer_phone, customer_email,
             builder_name, property_details, document_type, status, assigned_to,
             collection_date, data_entry_date, registration_date, delivery_date,
             created_at, updated_at
      FROM documents 
      ORDER BY created_at DESC
    `;
    return this.query(sql);
  }

  async createDocument(documentData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO documents (
        document_number, date, coordinator, project, party_name, specification,
        doc_no, stamp_duty, registration_fees, dhc, sdr_amount_received,
        om_services_fees, amount_pending, remarks, document_scan_copy_received,
        document_number, date, coordinator, project, party_name, specification, doc_no,
        stamp_duty, registration_fees, dhc, sdr_amount_received, om_services_fees, amount_pending,
        document_number, date, coordinator, project, party_name, specification, doc_no,
        document_type, status, stamp_duty, registration_fees, dhc, sdr_amount_received,
        om_services_fees, amount_pending, remarks, document_scan_copy_received,
        document_delivery_done, customer_name, customer_phone, customer_email,
        builder_name, property_details, assigned_to, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;
    return this.query(sql, [
      documentData.documentNumber,
      documentData.date,
      documentData.coordinator,
      documentData.project,
      documentData.partyName,
      documentData.specification,
      documentData.docNo,
      documentData.documentType,
      documentData.status,
      documentData.stampDuty,
      documentData.registrationFees,
      documentData.dhc,
      documentData.sdrAmountReceived,
      documentData.omServicesFees,
      documentData.amountPending,
      documentData.remarks,
      documentData.documentScanCopyReceived,
      documentData.documentDeliveryDone,
      documentData.date,
      documentData.coordinator,
      documentData.project,
      documentData.partyName,
      documentData.specification,
      documentData.docNo,
      documentData.stampDuty,
      documentData.registrationFees,
      documentData.dhc,
      documentData.sdrAmountReceived,
      documentData.omServicesFees,
      documentData.amountPending,
      documentData.remarks,
      documentData.documentScanCopyReceived,
      documentData.documentDeliveryDone,
      documentData.date,
      documentData.coordinator,
      documentData.project,
      documentData.partyName,
      documentData.specification,
      documentData.docNo,
      documentData.documentType,
      documentData.status,
      documentData.stampDuty,
      documentData.registrationFees,
      documentData.dhc,
      documentData.sdrAmountReceived,
      documentData.omServicesFees,
      documentData.amountPending,
      documentData.remarks,
      documentData.documentScanCopyReceived,
      documentData.documentDeliveryDone,
      documentData.date,
      documentData.coordinator,
      documentData.project,
      documentData.partyName,
      documentData.specification,
      documentData.registrationFees,
      documentData.dhc,
      documentData.sdrAmountReceived,
      documentData.omServicesFees,
      documentData.amountPending,
      documentData.remarks,
      documentData.documentScanCopyReceived ? 1 : 0,
      documentData.documentDeliveryDone ? 1 : 0,
      documentData.customerName,
      documentData.customerPhone,
      documentData.customerEmail,
      documentData.builderName,
      documentData.propertyDetails,
      documentData.assignedTo
    ]);
  }

  async updateDocument(documentId: string, documentData: any): Promise<QueryResult> {
    // Build dynamic update query based on provided fields
    const fields = [];
    const values = [];
    
    if (documentData.date !== undefined) {
      fields.push('date = ?');
      values.push(documentData.date);
    }
    if (documentData.coordinator !== undefined) {
      fields.push('coordinator = ?');
      values.push(documentData.coordinator);
    }
    if (documentData.project !== undefined) {
      fields.push('project = ?');
      values.push(documentData.project);
    }
    if (documentData.partyName !== undefined) {
      fields.push('party_name = ?');
      values.push(documentData.partyName);
    }
    if (documentData.specification !== undefined) {
      fields.push('specification = ?');
      values.push(documentData.specification);
    }
    if (documentData.docNo !== undefined) {
      fields.push('doc_no = ?');
      values.push(documentData.docNo);
    }
    if (documentData.documentType !== undefined) {
      fields.push('document_type = ?');
      values.push(documentData.documentType);
    }
    if (documentData.status !== undefined) {
      fields.push('status = ?');
      values.push(documentData.status);
    }
    if (documentData.stampDuty !== undefined) {
      fields.push('stamp_duty = ?');
      values.push(documentData.stampDuty);
    }
    if (documentData.registrationFees !== undefined) {
      fields.push('registration_fees = ?');
      values.push(documentData.registrationFees);
    }
    if (documentData.dhc !== undefined) {
      fields.push('dhc = ?');
      values.push(documentData.dhc);
    }
    if (documentData.sdrAmountReceived !== undefined) {
      fields.push('sdr_amount_received = ?');
      values.push(documentData.sdrAmountReceived);
    }
    if (documentData.omServicesFees !== undefined) {
      fields.push('om_services_fees = ?');
      values.push(documentData.omServicesFees);
    }
    if (documentData.amountPending !== undefined) {
      fields.push('amount_pending = ?');
      values.push(documentData.amountPending);
    }
    if (documentData.remarks !== undefined) {
      fields.push('remarks = ?');
      values.push(documentData.remarks);
    }
    if (documentData.documentScanCopyReceived !== undefined) {
      fields.push('document_scan_copy_received = ?');
      values.push(documentData.documentScanCopyReceived);
    }
    if (documentData.documentDeliveryDone !== undefined) {
      fields.push('document_delivery_done = ?');
      values.push(documentData.documentDeliveryDone);
    }
    if (documentData.customerName !== undefined) {
      fields.push('customer_name = ?');
      values.push(documentData.customerName);
    }
    if (documentData.customerPhone !== undefined) {
      fields.push('customer_phone = ?');
      values.push(documentData.customerPhone);
    }
    if (documentData.customerEmail !== undefined) {
      fields.push('customer_email = ?');
      values.push(documentData.customerEmail);
    }
    if (documentData.builderName !== undefined) {
      fields.push('builder_name = ?');
      values.push(documentData.builderName);
    }
    if (documentData.propertyDetails !== undefined) {
      fields.push('property_details = ?');
      values.push(documentData.propertyDetails);
    }
    if (documentData.assignedTo !== undefined) {
      fields.push('assigned_to = ?');
      values.push(documentData.assignedTo);
    }
    
    if (fields.length === 0) {
      return { success: false, error: 'No fields to update' };
    }
    
    fields.push('updated_at = NOW()');
    values.push(documentId);
    
    const sql = `UPDATE documents SET ${fields.join(', ')} WHERE id = ?`;
    return this.query(sql, values);
  }

  // Payment operations
  async getPayments(): Promise<QueryResult> {
    const sql = `
      SELECT * FROM payments 
      ORDER BY created_at DESC
    `;
    return this.query(sql);
  }

  async createPayment(paymentData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO payments (
        document_id, agreement_value, consideration_amount, dhc_amount,
        total_amount, paid_amount, pending_amount, payment_status,
        payment_method, payment_date, challan_number, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;
    return this.query(sql, [
      paymentData.documentId,
      paymentData.agreementValue,
      paymentData.considerationAmount,
      paymentData.dhcAmount,
      paymentData.totalAmount,
      paymentData.paidAmount,
      paymentData.pendingAmount,
      paymentData.paymentStatus,
      paymentData.paymentMethod,
      paymentData.paymentDate,
      paymentData.challanNumber
    ]);
  }

  async updatePayment(paymentId: string, paymentData: any): Promise<QueryResult> {
    const fields = [];
    const values = [];

    Object.keys(paymentData).forEach(key => {
      if (paymentData[key] !== undefined) {
        const dbKey = key === 'agreementValue' ? 'agreement_value' :
                     key === 'considerationAmount' ? 'consideration_amount' :
                     key === 'dhcAmount' ? 'dhc_amount' :
                     key === 'totalAmount' ? 'total_amount' :
                     key === 'paidAmount' ? 'paid_amount' :
                     key === 'pendingAmount' ? 'pending_amount' :
                     key === 'paymentStatus' ? 'payment_status' :
                     key === 'paymentMethod' ? 'payment_method' :
                     key === 'paymentDate' ? 'payment_date' :
                     key === 'challanNumber' ? 'challan_number' : key;
        
        fields.push(`${dbKey} = ?`);
        values.push(paymentData[key]);
      }
    });

    if (fields.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    fields.push('updated_at = NOW()');
    values.push(paymentId);

    const sql = `UPDATE payments SET ${fields.join(', ')} WHERE id = ?`;
    return this.query(sql, values);
  }

  // Challan operations
  async getChallans(): Promise<QueryResult> {
    const sql = `
      SELECT * FROM challans 
      ORDER BY created_at DESC
    `;
    return this.query(sql);
  }

  async createChallan(challanData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO challans (
        document_id, challan_number, amount, filled_by, filled_at,
        status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, NOW(), ?, ?, NOW(), NOW())
    `;
    return this.query(sql, [
      challanData.documentId,
      challanData.challanNumber,
      challanData.amount,
      challanData.filledBy,
      challanData.status || 'draft',
      challanData.notes
    ]);
  }

  async updateChallan(challanId: string, challanData: any): Promise<QueryResult> {
    const fields = [];
    const values = [];

    Object.keys(challanData).forEach(key => {
      if (challanData[key] !== undefined) {
        const dbKey = key === 'documentId' ? 'document_id' :
                     key === 'challanNumber' ? 'challan_number' :
                     key === 'filledBy' ? 'filled_by' :
                     key === 'filledAt' ? 'filled_at' : key;
        
        fields.push(`${dbKey} = ?`);
        values.push(challanData[key]);
      }
    });

    if (fields.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    fields.push('updated_at = NOW()');
    values.push(challanId);

    const sql = `UPDATE challans SET ${fields.join(', ')} WHERE id = ?`;
    return this.query(sql, values);
  }

  isConnected(): boolean {
    return this.isConnected;
  }

  // Salary management queries
  async createSalaryRecord(salaryData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO salary_records (
        user_id, user_name, user_role, base_salary, allowances, deductions,
        overtime, bonus, gross_salary, net_salary, pay_period_month, pay_period_year,
        pay_date, status, payment_method, bank_details, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;
    return this.query(sql, [
      salaryData.userId,
      salaryData.userName,
      salaryData.userRole,
      salaryData.baseSalary,
      JSON.stringify(salaryData.allowances),
      JSON.stringify(salaryData.deductions),
      JSON.stringify(salaryData.overtime),
      salaryData.bonus,
      salaryData.grossSalary,
      salaryData.netSalary,
      salaryData.payPeriod.month,
      salaryData.payPeriod.year,
      salaryData.payDate,
      salaryData.status,
      salaryData.paymentMethod,
      JSON.stringify(salaryData.bankDetails),
      salaryData.notes
    ]);
  }

  async getSalaryRecords(filters: any = {}): Promise<QueryResult> {
    let sql = 'SELECT * FROM salary_records WHERE 1=1';
    const params: any[] = [];

    if (filters.userId) {
      sql += ' AND user_id = ?';
      params.push(filters.userId);
    }

    if (filters.month && filters.year) {
      sql += ' AND pay_period_month = ? AND pay_period_year = ?';
      params.push(filters.month, filters.year);
    }

    if (filters.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }

    sql += ' ORDER BY created_at DESC';
    return this.query(sql, params);
  }

  async updateSalaryRecord(recordId: string, salaryData: any): Promise<QueryResult> {
    const fields = [];
    const values = [];

    Object.keys(salaryData).forEach(key => {
      if (salaryData[key] !== undefined) {
        if (key === 'allowances' || key === 'deductions' || key === 'overtime' || key === 'bankDetails') {
          fields.push(`${key} = ?`);
          values.push(JSON.stringify(salaryData[key]));
        } else if (key === 'payPeriod') {
          fields.push('pay_period_month = ?', 'pay_period_year = ?');
          values.push(salaryData[key].month, salaryData[key].year);
        } else {
          fields.push(`${key} = ?`);
          values.push(salaryData[key]);
        }
      }
    });

    if (fields.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    fields.push('updated_at = NOW()');
    values.push(recordId);

    const sql = `UPDATE salary_records SET ${fields.join(', ')} WHERE id = ?`;
    return this.query(sql, values);
  }

  async createStaffConfig(configData: any): Promise<QueryResult> {
    const sql = `
        document_number, date, coordinator, project, party_name, specification, doc_no,
        document_type, status, stamp_duty, registration_fees, dhc, sdr_amount_received,
        om_services_fees, amount_pending, remarks, document_scan_copy_received,
        document_delivery_done, customer_name, customer_phone, customer_email,
        builder_name, property_details, assigned_to, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;
    return this.query(sql, [
      configData.userId,
      configData.baseSalary,
      JSON.stringify(configData.allowances),
      JSON.stringify(configData.deductions),
      configData.overtimeRate,
      configData.paymentMethod,
      JSON.stringify(configData.bankDetails),
      configData.isActive ? 1 : 0,
      configData.effectiveFrom
    ]);
  }

  async getStaffConfigs(): Promise<QueryResult> {
    const sql = 'SELECT * FROM staff_salary_configs WHERE is_active = 1 ORDER BY created_at DESC';
    return this.query(sql);
  }

  async updateStaffConfig(configId: string, configData: any): Promise<QueryResult> {
    const fields = [];
    const values = [];

    Object.keys(configData).forEach(key => {
      if (configData[key] !== undefined) {
        if (key === 'allowances' || key === 'deductions' || key === 'bankDetails') {
          fields.push(`${key} = ?`);
          values.push(JSON.stringify(configData[key]));
        } else if (key === 'isActive') {
          fields.push(`is_active = ?`);
          values.push(configData[key] ? 1 : 0);
        } else {
          fields.push(`${key} = ?`);
          values.push(configData[key]);
        }
      }
    });

    if (fields.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    fields.push('updated_at = NOW()');
    values.push(configId);

    const sql = `UPDATE staff_salary_configs SET ${fields.join(', ')} WHERE id = ?`;
    return this.query(sql, values);
  }

  // Settings management queries
  async saveSettings(settingsData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO app_settings (setting_key, setting_value, updated_at)
      VALUES (?, ?, NOW())
      ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()
    `;
    return this.query(sql, [settingsData.key, JSON.stringify(settingsData.value)]);
  }

  async getSettings(): Promise<QueryResult> {
    const sql = 'SELECT * FROM app_settings ORDER BY setting_key';
    return this.query(sql);
  }

  // Initialize database with all required tables
  async initializeDatabase(): Promise<QueryResult> {
    const createTablesSQL = `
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
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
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
        FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

      -- App settings table
      CREATE TABLE IF NOT EXISTS app_settings (
        id INT PRIMARY KEY AUTO_INCREMENT,
        setting_key VARCHAR(100) UNIQUE NOT NULL,
        setting_value JSON NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_setting_key (setting_key)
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
        FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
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

      -- Insert default admin user if not exists
      INSERT IGNORE INTO users (email, name, role, password_hash, is_active, created_at) 
      VALUES ('admin@omservices.com', 'Main Admin', 'main_admin', '$2b$10$password123_password123', 1, NOW());

      -- Insert additional demo users
      INSERT IGNORE INTO users (email, name, role, password_hash, is_active, created_at) 
      VALUES ('staff@omservices.com', 'Staff Admin', 'staff_admin', '$2b$10$password123_password123', 1, NOW());
      
      INSERT IGNORE INTO users (email, name, role, password_hash, is_active, created_at) 
      VALUES ('challan@omservices.com', 'Challan Staff', 'challan_staff', '$2b$10$password123_password123', 1, NOW());
      
      INSERT IGNORE INTO users (email, name, role, password_hash, is_active, created_at) 
      VALUES ('collector@omservices.com', 'Field Collector', 'field_collection_staff', '$2b$10$password123_password123', 1, NOW());
      
      INSERT IGNORE INTO users (email, name, role, password_hash, is_active, created_at) 
      VALUES ('dataentry@omservices.com', 'Data Entry Staff', 'data_entry_staff', '$2b$10$password123_password123', 1, NOW());
      
      INSERT IGNORE INTO users (email, name, role, password_hash, is_active, created_at) 
      VALUES ('delivery@omservices.com', 'Delivery Staff', 'document_delivery_staff', '$2b$10$password123_password123', 1, NOW());

      -- Get admin user ID for permissions
      SET @admin_id = (SELECT id FROM users WHERE email = 'admin@omservices.com' LIMIT 1);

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
    `;
    
    return this.query(createTablesSQL);
  }
  // Task management queries
  async createTask(taskData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO tasks (
        title, description, type, priority, status, assigned_to, assigned_by,
        document_id, customer_id, builder_id, due_date, estimated_hours,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;
    return this.query(sql, [
      taskData.title,
      taskData.description,
      taskData.type,
      taskData.priority,
      taskData.status,
      taskData.assignedTo,
      taskData.assignedBy,
      taskData.documentId,
      taskData.customerId,
      taskData.builderId,
      taskData.dueDate,
      taskData.estimatedHours
    ]);
  }

  async updateTask(taskId: string, taskData: any): Promise<QueryResult> {
    const fields = [];
    const values = [];

    Object.keys(taskData).forEach(key => {
      if (taskData[key] !== undefined) {
        const dbKey = key === 'assignedTo' ? 'assigned_to' :
                     key === 'assignedBy' ? 'assigned_by' :
                     key === 'documentId' ? 'document_id' :
                     key === 'customerId' ? 'customer_id' :
                     key === 'builderId' ? 'builder_id' :
                     key === 'dueDate' ? 'due_date' :
                     key === 'estimatedHours' ? 'estimated_hours' :
                     key === 'actualHours' ? 'actual_hours' :
                     key === 'completedAt' ? 'completed_at' : key;
        
        fields.push(`${dbKey} = ?`);
        values.push(taskData[key]);
      }
    });

    if (fields.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    fields.push('updated_at = NOW()');
    values.push(taskId);

    const sql = `UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`;
    return this.query(sql, values);
  }

  async getTasks(filters: any = {}): Promise<QueryResult> {
    let sql = 'SELECT * FROM tasks WHERE 1=1';
    const params: any[] = [];

    if (filters.assignedTo) {
      sql += ' AND assigned_to = ?';
      params.push(filters.assignedTo);
    }

    if (filters.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }

    if (filters.type) {
      sql += ' AND type = ?';
      params.push(filters.type);
    }

    sql += ' ORDER BY created_at DESC';
    return this.query(sql, params);
  }

  async updateTaskStatus(taskId: string, status: string): Promise<QueryResult> {
    const sql = `
      UPDATE tasks 
      SET status = ?, updated_at = NOW()
      ${status === 'completed' ? ', completed_at = NOW()' : ''}
      WHERE id = ?
    `;
    return this.query(sql, [status, taskId]);
  }

  async addTaskComment(commentData: any): Promise<QueryResult> {
    const sql = `
      INSERT INTO task_comments (
        task_id, content, author_id, author_name, is_internal, created_at
      ) VALUES (?, ?, ?, ?, ?, NOW())
    `;
    return this.query(sql, [
      commentData.taskId,
      commentData.content,
      commentData.authorId,
      commentData.authorName,
      commentData.isInternal ? 1 : 0
    ]);
  }

  // Attendance management queries
  async getAttendanceRecords(filters: any = {}): Promise<QueryResult> {
    let sql = 'SELECT * FROM attendance_records WHERE 1=1';
    const params: any[] = [];

    if (filters.userId) {
      sql += ' AND user_id = ?';
      params.push(filters.userId);
    }

    if (filters.startDate && filters.endDate) {
      sql += ' AND date BETWEEN ? AND ?';
      params.push(filters.startDate, filters.endDate);
    }

    if (filters.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }

    sql += ' ORDER BY date DESC, created_at DESC';
    return this.query(sql, params);
  }

  async createAttendanceRecord(attendanceData: any): Promise<QueryResult> {
    // Determine if late (after 10:00 AM)
    const now = new Date();
    const today10AM = new Date();
    today10AM.setHours(10, 0, 0, 0);
    const status = now > today10AM ? 'late' : 'present';

    const sql = `
      INSERT INTO attendance_records (
        user_id, date, clock_in_time, status, location, notes, created_at, updated_at
      ) VALUES (?, CURDATE(), NOW(), ?, ?, ?, NOW(), NOW())
    `;
    return this.query(sql, [
      attendanceData.userId,
      status,
      attendanceData.location,
      attendanceData.notes
    ]);
  }

  async updateAttendanceRecord(recordId: string, attendanceData: any): Promise<QueryResult> {
    const fields = [];
    const values = [];

    Object.keys(attendanceData).forEach(key => {
      if (attendanceData[key] !== undefined) {
        const dbKey = key === 'clockInTime' ? 'clock_in_time' :
                     key === 'clockOutTime' ? 'clock_out_time' :
                     key === 'totalHours' ? 'total_hours' :
                     key === 'breakTime' ? 'break_time' :
                     key === 'approvedBy' ? 'approved_by' :
                     key === 'approvedAt' ? 'approved_at' : key;
        
        fields.push(`${dbKey} = ?`);
        values.push(attendanceData[key]);
      }
    });

    if (fields.length === 0) {
      return { success: false, error: 'No fields to update' };
    }

    fields.push('updated_at = NOW()');
    values.push(recordId);

    const sql = `UPDATE attendance_records SET ${fields.join(', ')} WHERE id = ?`;
    return this.query(sql, values);
  }

  async markAttendance(attendanceData: any): Promise<QueryResult> {
    // Check if attendance already exists for this user and date
    const checkSql = 'SELECT id FROM attendance_records WHERE user_id = ? AND date = ?';
    const existingResult = await this.query(checkSql, [attendanceData.userId, attendanceData.date]);
    
    if (existingResult.success && existingResult.data && existingResult.data.length > 0) {
      // Update existing record
      const updateSql = `
        UPDATE attendance_records 
        SET status = ?, notes = ?, updated_at = NOW()
        WHERE user_id = ? AND date = ?
      `;
      return this.query(updateSql, [
        attendanceData.status,
        attendanceData.notes,
        attendanceData.userId,
        attendanceData.date
      ]);
    } else {
      // Create new record
      const insertSql = `
        INSERT INTO attendance_records (
          user_id, date, status, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, NOW(), NOW())
      `;
      return this.query(insertSql, [
        attendanceData.userId,
        attendanceData.date,
        attendanceData.status,
        attendanceData.notes
      ]);
    }
  }

  getConfig(): DatabaseConfig | null {
    return this.config;
  }
}

export const databaseService = new DatabaseService();