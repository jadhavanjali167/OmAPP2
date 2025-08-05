import React, { useState } from 'react';
import { X, Save, User, Building, FileText, MapPin, ChevronDown, Calendar, DollarSign, Hash, Clipboard, CheckSquare } from 'lucide-react';
import { DocumentType, DocumentStatus } from '../../types';
import { useDocuments } from '../../hooks/useDocuments';
import { useCustomers } from '../../hooks/useCustomers';
import { useBuilders } from '../../hooks/useBuilders';
import { useUsers } from '../../hooks/useUsers';

interface CreateDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateDocumentModal({ isOpen, onClose }: CreateDocumentModalProps) {
  const { createDocument, loading } = useDocuments();
  const { customers } = useCustomers();
  const { builders } = useBuilders();
  const { users } = useUsers();
  
  const [formData, setFormData] = useState({
    // New comprehensive fields
    date: new Date().toISOString().split('T')[0],
    coordinator: '',
    project: '',
    partyName: '',
    specification: '',
    docNo: '',
    stampDuty: '',
    registrationFees: '',
    dhc: '',
    sdrAmountReceived: '',
    omServicesFees: '',
    amountPending: '',
    remarks: '',
    documentScanCopyReceived: false,
    documentDeliveryDone: false,
    // Existing fields
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    builderName: '',
    propertyDetails: '',
    documentType: 'agreement' as DocumentType,
    status: 'pending_collection' as DocumentStatus,
    assignedTo: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [showBuilderDropdown, setShowBuilderDropdown] = useState(false);
  const [filteredCustomers, setFilteredCustomers] = useState<any[]>([]);
  const [filteredBuilders, setFilteredBuilders] = useState<any[]>([]);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.date) {
      newErrors.date = 'Date is required';
    }
    if (!formData.coordinator.trim()) {
      newErrors.coordinator = 'Coordinator is required';
    }
    if (!formData.project.trim()) {
      newErrors.project = 'Project is required';
    }
    if (!formData.partyName.trim()) {
      newErrors.partyName = 'Party name is required';
    }
    if (!formData.customerName.trim()) {
      newErrors.customerName = 'Customer name is required';
    }
    if (!formData.customerPhone.trim()) {
      newErrors.customerPhone = 'Phone number is required';
    }
    if (!formData.builderName.trim()) {
      newErrors.builderName = 'Builder name is required';
    }
    if (!formData.propertyDetails.trim()) {
      newErrors.propertyDetails = 'Property details are required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCustomerNameChange = (value: string) => {
    setFormData({...formData, customerName: value});
    
    if (value.length >= 3) {
      const filtered = customers.filter(customer =>
        customer.name.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredCustomers(filtered);
      setShowCustomerDropdown(filtered.length > 0);
    } else {
      setShowCustomerDropdown(false);
      setFilteredCustomers([]);
    }
  };

  const handleBuilderNameChange = (value: string) => {
    setFormData({...formData, builderName: value});
    
    if (value.length >= 3) {
      const filtered = builders.filter(builder =>
        builder.name.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredBuilders(filtered);
      setShowBuilderDropdown(filtered.length > 0);
    } else {
      setShowBuilderDropdown(false);
      setFilteredBuilders([]);
    }
  };

  const selectCustomer = (customer: any) => {
    setFormData({
      ...formData,
      customerName: customer.name,
      customerPhone: customer.phone,
      customerEmail: customer.email || '',
    });
    setShowCustomerDropdown(false);
    setFilteredCustomers([]);
  };

  const selectBuilder = (builder: any) => {
    setFormData({
      ...formData,
      builderName: builder.name,
    });
    setShowBuilderDropdown(false);
    setFilteredBuilders([]);
  };

  const calculateAmountPending = () => {
    const totalAmount = (parseFloat(formData.stampDuty) || 0) + 
                      (parseFloat(formData.registrationFees) || 0) + 
                      (parseFloat(formData.dhc) || 0) + 
                      (parseFloat(formData.omServicesFees) || 0);
    const received = parseFloat(formData.sdrAmountReceived) || 0;
    const pending = totalAmount - received;
    setFormData(prev => ({ ...prev, amountPending: pending.toString() }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    try {
      await createDocument({
        // New comprehensive fields
        date: new Date(formData.date),
        coordinator: formData.coordinator,
        project: formData.project,
        partyName: formData.partyName,
        specification: formData.specification,
        docNo: formData.docNo,
        stampDuty: parseFloat(formData.stampDuty) || 0,
        registrationFees: parseFloat(formData.registrationFees) || 0,
        dhc: parseFloat(formData.dhc) || 0,
        sdrAmountReceived: parseFloat(formData.sdrAmountReceived) || 0,
        omServicesFees: parseFloat(formData.omServicesFees) || 0,
        amountPending: parseFloat(formData.amountPending) || 0,
        remarks: formData.remarks,
        documentScanCopyReceived: formData.documentScanCopyReceived,
        documentDeliveryDone: formData.documentDeliveryDone,
        // Existing fields
        customerName: formData.customerName,
        customerPhone: formData.customerPhone,
        customerEmail: formData.customerEmail,
        builderName: formData.builderName,
        propertyDetails: formData.propertyDetails,
        documentType: formData.documentType,
        status: formData.status,
        assignedTo: formData.assignedTo,
      });
      onClose();
      setFormData({
        date: new Date().toISOString().split('T')[0],
        coordinator: '',
        project: '',
        partyName: '',
        specification: '',
        docNo: '',
        stampDuty: '',
        registrationFees: '',
        dhc: '',
        sdrAmountReceived: '',
        omServicesFees: '',
        amountPending: '',
        remarks: '',
        documentScanCopyReceived: false,
        documentDeliveryDone: false,
        customerName: '',
        customerPhone: '',
        customerEmail: '',
        builderName: '',
        propertyDetails: '',
        documentType: 'agreement',
        status: 'pending_collection',
        assignedTo: '',
      });
      setErrors({});
    } catch (error) {
      console.error('Error creating document:', error);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center">
            <FileText className="w-5 h-5 mr-2 text-orange-600" />
            Create New Document
          </h3>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Basic Document Information */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-gray-900 flex items-center">
                <FileText className="w-4 h-4 mr-2 text-orange-600" />
                Basic Document Information
              </h4>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Date *
                </label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({...formData, date: e.target.value})}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.date ? 'border-red-300' : 'border-gray-300'
                  }`}
                />
                {errors.date && (
                  <p className="text-red-600 text-sm mt-1">{errors.date}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Co-ordinator *
                </label>
                <select
                  value={formData.coordinator}
                  onChange={(e) => setFormData({...formData, coordinator: e.target.value})}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.coordinator ? 'border-red-300' : 'border-gray-300'
                  }`}
                >
                  <option value="">Select coordinator</option>
                  {users.filter(u => u.isActive).map(user => (
                    <option key={user.id} value={user.name}>
                      {user.name}
                    </option>
                  ))}
                </select>
                {errors.coordinator && (
                  <p className="text-red-600 text-sm mt-1">{errors.coordinator}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Project *
                </label>
                <input
                  type="text"
                  value={formData.project}
                  onChange={(e) => setFormData({...formData, project: e.target.value})}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.project ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Enter project name"
                />
                {errors.project && (
                  <p className="text-red-600 text-sm mt-1">{errors.project}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Party Name *
                </label>
                <input
                  type="text"
                  value={formData.partyName}
                  onChange={(e) => setFormData({...formData, partyName: e.target.value})}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.partyName ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Enter party name"
                />
                {errors.partyName && (
                  <p className="text-red-600 text-sm mt-1">{errors.partyName}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Specification
                </label>
                <textarea
                  value={formData.specification}
                  onChange={(e) => setFormData({...formData, specification: e.target.value})}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                  rows={3}
                  placeholder="Enter specification details"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Document Type *
                </label>
                <select
                  value={formData.documentType}
                  onChange={(e) => setFormData({...formData, documentType: e.target.value as DocumentType})}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="agreement">Agreement</option>
                  <option value="lease_deed">Lease Deed</option>
                  <option value="sale_deed">Sale Deed</option>
                  <option value="mutation">Mutation</option>
                  <option value="partition_deed">Partition Deed</option>
                  <option value="gift_deed">Gift Deed</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Document Status *
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({...formData, status: e.target.value as DocumentStatus})}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="pending_collection">Pending Collection</option>
                  <option value="collected">Collected</option>
                  <option value="data_entry_pending">Data Entry Pending</option>
                  <option value="data_entry_completed">Data Entry Completed</option>
                  <option value="registration_pending">Registration Pending</option>
                  <option value="registered">Registered</option>
                  <option value="ready_for_delivery">Ready for Delivery</option>
                  <option value="delivered">Delivered</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  DocNo.
                </label>
                <input
                  type="text"
                  value={formData.docNo}
                  onChange={(e) => setFormData({...formData, docNo: e.target.value})}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter document number"
                />
              </div>
            </div>

            {/* Financial Information */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-gray-900 flex items-center">
                <DollarSign className="w-4 h-4 mr-2 text-green-600" />
                Financial Information
              </h4>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Stamp Duty (₹)
                </label>
                <input
                  type="number"
                  value={formData.stampDuty}
                  onChange={(e) => {
                    setFormData({...formData, stampDuty: e.target.value});
                    setTimeout(calculateAmountPending, 100);
                  }}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter stamp duty amount"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Registration Fees (₹)
                </label>
                <input
                  type="number"
                  value={formData.registrationFees}
                  onChange={(e) => {
                    setFormData({...formData, registrationFees: e.target.value});
                    setTimeout(calculateAmountPending, 100);
                  }}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter registration fees"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  DHC (₹)
                </label>
                <input
                  type="number"
                  value={formData.dhc}
                  onChange={(e) => {
                    setFormData({...formData, dhc: e.target.value});
                    setTimeout(calculateAmountPending, 100);
                  }}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter DHC amount"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  SDR Amount Received (₹)
                </label>
                <input
                  type="number"
                  value={formData.sdrAmountReceived}
                  onChange={(e) => {
                    setFormData({...formData, sdrAmountReceived: e.target.value});
                    setTimeout(calculateAmountPending, 100);
                  }}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter amount received"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Om Services Fees (₹)
                </label>
                <input
                  type="number"
                  value={formData.omServicesFees}
                  onChange={(e) => {
                    setFormData({...formData, omServicesFees: e.target.value});
                    setTimeout(calculateAmountPending, 100);
                  }}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter Om Services fees"
                  min="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Amount Pending (₹)
                </label>
                <input
                  type="number"
                  value={formData.amountPending}
                  onChange={(e) => setFormData({...formData, amountPending: e.target.value})}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
                  placeholder="Auto-calculated"
                  readOnly
                />
                <button
                  type="button"
                  onClick={calculateAmountPending}
                  className="mt-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  Recalculate Pending Amount
                </button>
              </div>

              {/* Document Status Checkboxes */}
              <div className="space-y-3 pt-4 border-t border-gray-200">
                <h5 className="text-sm font-medium text-gray-900">Document Status</h5>
                
                <label className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={formData.documentScanCopyReceived}
                    onChange={(e) => setFormData({...formData, documentScanCopyReceived: e.target.checked})}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Document Scan Copy Received</span>
                </label>

                <label className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={formData.documentDeliveryDone}
                    onChange={(e) => setFormData({...formData, documentDeliveryDone: e.target.checked})}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Document Delivery Done</span>
                </label>
              </div>
            </div>

            {/* Customer & Builder Information */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-gray-900 flex items-center">
                <User className="w-4 h-4 mr-2 text-green-600" />
                Customer & Builder Information
              </h4>

              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Customer Name *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.customerName}
                    onChange={(e) => handleCustomerNameChange(e.target.value)}
                    onFocus={() => {
                      if (formData.customerName.length >= 3 && filteredCustomers.length > 0) {
                        setShowCustomerDropdown(true);
                      }
                    }}
                    onBlur={() => {
                      setTimeout(() => setShowCustomerDropdown(false), 200);
                    }}
                    className={`w-full p-3 pr-10 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.customerName ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="Type customer name (3+ letters for suggestions)"
                  />
                  {formData.customerName.length >= 3 && (
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  )}
                </div>
                
                {showCustomerDropdown && filteredCustomers.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {filteredCustomers.map((customer) => (
                      <div
                        key={customer.id}
                        onClick={() => selectCustomer(customer)}
                        className="p-3 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <User className="w-4 h-4 text-blue-600" />
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">{customer.name}</p>
                            <p className="text-sm text-gray-500">{customer.phone}</p>
                            {customer.email && (
                              <p className="text-xs text-gray-400">{customer.email}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                
                {errors.customerName && (
                  <p className="text-red-600 text-sm mt-1">{errors.customerName}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  value={formData.customerPhone}
                  onChange={(e) => setFormData({...formData, customerPhone: e.target.value})}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.customerPhone ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Enter phone number"
                />
                {errors.customerPhone && (
                  <p className="text-red-600 text-sm mt-1">{errors.customerPhone}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  value={formData.customerEmail}
                  onChange={(e) => setFormData({...formData, customerEmail: e.target.value})}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter email address"
                />
              </div>

              <div className="relative">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Builder Name *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.builderName}
                    onChange={(e) => handleBuilderNameChange(e.target.value)}
                    onFocus={() => {
                      if (formData.builderName.length >= 3 && filteredBuilders.length > 0) {
                        setShowBuilderDropdown(true);
                      }
                    }}
                    onBlur={() => {
                      setTimeout(() => setShowBuilderDropdown(false), 200);
                    }}
                    className={`w-full p-3 pr-10 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.builderName ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="Type builder name (3+ letters for suggestions)"
                  />
                  {formData.builderName.length >= 3 && (
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  )}
                </div>
                
                {showBuilderDropdown && filteredBuilders.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {filteredBuilders.map((builder) => (
                      <div
                        key={builder.id}
                        onClick={() => selectBuilder(builder)}
                        className="p-3 hover:bg-purple-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                            <Building className="w-4 h-4 text-purple-600" />
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">{builder.name}</p>
                            <p className="text-sm text-gray-500">{builder.contactPerson}</p>
                            <p className="text-xs text-gray-400">{builder.phone}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                
                {errors.builderName && (
                  <p className="text-red-600 text-sm mt-1">{errors.builderName}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
                  <MapPin className="w-4 h-4 mr-2 text-orange-600" />
                  Property Details *
                </label>
                <textarea
                  value={formData.propertyDetails}
                  onChange={(e) => setFormData({...formData, propertyDetails: e.target.value})}
                  className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none ${
                    errors.propertyDetails ? 'border-red-300' : 'border-gray-300'
                  }`}
                  rows={4}
                  placeholder="Enter complete property details including address, plot number, etc."
                />
                {errors.propertyDetails && (
                  <p className="text-red-600 text-sm mt-1">{errors.propertyDetails}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Assigned To
                </label>
                <select
                  value={formData.assignedTo}
                  onChange={(e) => setFormData({...formData, assignedTo: e.target.value})}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select staff member</option>
                  {users.filter(u => u.isActive).map(user => (
                    <option key={user.id} value={user.name}>
                      {user.name} ({user.role.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Remarks
                </label>
                <textarea
                  value={formData.remarks}
                  onChange={(e) => setFormData({...formData, remarks: e.target.value})}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                  rows={3}
                  placeholder="Enter any remarks or special notes"
                />
              </div>
            </div>
          </div>

          {/* Financial Summary */}
          {(formData.stampDuty || formData.registrationFees || formData.dhc || formData.omServicesFees) && (
            <div className="mt-8 p-6 bg-gray-50 rounded-xl border border-gray-200">
              <h4 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                <DollarSign className="w-5 h-5 mr-2 text-green-600" />
                Financial Summary
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Stamp Duty:</span>
                    <span className="font-medium">₹{parseFloat(formData.stampDuty || '0').toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Registration Fees:</span>
                    <span className="font-medium">₹{parseFloat(formData.registrationFees || '0').toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">DHC:</span>
                    <span className="font-medium">₹{parseFloat(formData.dhc || '0').toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Om Services Fees:</span>
                    <span className="font-medium">₹{parseFloat(formData.omServicesFees || '0').toLocaleString('en-IN')}</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm font-medium border-t pt-2">
                    <span className="text-gray-900">Total Amount:</span>
                    <span className="text-blue-600">
                      ₹{((parseFloat(formData.stampDuty || '0') + 
                          parseFloat(formData.registrationFees || '0') + 
                          parseFloat(formData.dhc || '0') + 
                          parseFloat(formData.omServicesFees || '0'))).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Amount Received:</span>
                    <span className="font-medium text-green-600">₹{parseFloat(formData.sdrAmountReceived || '0').toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-sm font-medium">
                    <span className="text-gray-900">Amount Pending:</span>
                    <span className="text-orange-600">₹{parseFloat(formData.amountPending || '0').toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Smart Suggestions Notice */}
          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <h4 className="text-sm font-medium text-blue-900 mb-1">Smart Features</h4>
                <div className="text-sm text-blue-800 space-y-1">
                  <p>• Type 3+ letters in Customer or Builder name fields to see suggestions</p>
                  <p>• Amount Pending is auto-calculated based on total fees and received amount</p>
                  <p>• All data is automatically saved to your MySQL database</p>
                  <p>• New customers and builders are automatically created if not found</p>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end space-x-3 mt-8 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-gradient-primary hover:opacity-90 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-medium transition-all duration-300 flex items-center shadow-lg hover:shadow-xl"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                  Creating...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Create Document
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}