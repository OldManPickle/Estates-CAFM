import React, { useState, useEffect } from 'react';
import { ContractorSupplier, ContractorStatus, ContractorTrade } from '../../types';
import { 
  X, 
  Building2, 
  Phone, 
  PhoneCall, 
  Mail, 
  User, 
  ShieldCheck, 
  AlertTriangle, 
  FileText, 
  Calendar, 
  MapPin, 
  Check, 
  Hash
} from 'lucide-react';
import { ConfirmationDialog } from '../ConfirmationDialog';

interface ContractorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (contractor: ContractorSupplier) => void;
  contractorToEdit?: ContractorSupplier | null;
  contractor?: ContractorSupplier | null;
}

export const STANDARD_TRADES: ContractorTrade[] = [
  'HVAC',
  'Electrical',
  'Plumbing',
  'Cleaning',
  'Lifts & Escalators',
  'Fire & Security',
  'Fall Protection & Access',
  'Water Hygiene & Legionella',
  'Building Fabric & Roofing',
  'Catering & Kitchen Equipment',
  'Pest Control',
  'Waste & Environmental',
  'General Building Services',
];

export const SLA_OPTIONS = [
  'Gold - 2hr Emergency Callout',
  'Silver - 4hr Emergency',
  'Bronze - Next Day',
  'Standard SLA',
];

export const ContractorModal: React.FC<ContractorModalProps> = ({
  isOpen,
  onClose,
  onSave,
  contractorToEdit,
  contractor,
}) => {
  const targetContractor = contractorToEdit ?? contractor ?? null;
  const [companyName, setCompanyName] = useState('');
  const [tradeCategory, setTradeCategory] = useState<string>('HVAC');
  const [isCustomTrade, setIsCustomTrade] = useState(false);
  const [accountNumber, setAccountNumber] = useState('');
  const [status, setStatus] = useState<ContractorStatus>('Active');

  const [primaryContactName, setPrimaryContactName] = useState('');
  const [email, setEmail] = useState('');
  const [officePhone, setOfficePhone] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');

  const [address, setAddress] = useState('');
  const [slaLevel, setSlaLevel] = useState('Gold - 2hr Emergency Callout');
  const [insuranceExpiry, setInsuranceExpiry] = useState('');
  const [contractRenewalDate, setContractRenewalDate] = useState('');
  const [notes, setNotes] = useState('');

  const [validationError, setValidationError] = useState('');
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<ContractorSupplier | null>(null);

  useEffect(() => {
    if (targetContractor) {
      setCompanyName(targetContractor.companyName || '');
      if (STANDARD_TRADES.includes(targetContractor.tradeCategory)) {
        setTradeCategory(targetContractor.tradeCategory);
        setIsCustomTrade(false);
      } else {
        setTradeCategory(targetContractor.tradeCategory || '');
        setIsCustomTrade(true);
      }
      setAccountNumber(targetContractor.accountNumber || '');
      setStatus(targetContractor.status || 'Active');
      setPrimaryContactName(targetContractor.primaryContactName || '');
      setEmail(targetContractor.email || '');
      setOfficePhone(targetContractor.officePhone || '');
      setEmergencyPhone(targetContractor.emergencyPhone || '');
      setAddress(targetContractor.address || '');
      setSlaLevel(targetContractor.slaLevel || 'Gold - 2hr Emergency Callout');
      setInsuranceExpiry(targetContractor.insuranceExpiry || '');
      setContractRenewalDate(targetContractor.contractRenewalDate || '');
      setNotes(targetContractor.notes || '');
    } else {
      // Defaults for new contractor
      const randomSuffix = Math.floor(100 + Math.random() * 900);
      setCompanyName('');
      setTradeCategory('HVAC');
      setIsCustomTrade(false);
      setAccountNumber(`GC-CON-${randomSuffix}`);
      setStatus('Active');
      setPrimaryContactName('');
      setEmail('');
      setOfficePhone('');
      setEmergencyPhone('');
      setAddress('');
      setSlaLevel('Gold - 2hr Emergency Callout');
      setInsuranceExpiry('');
      setContractRenewalDate('');
      setNotes('');
    }
    setValidationError('');
  }, [targetContractor, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setValidationError('Company Name is required.');
      return;
    }
    if (!accountNumber.trim()) {
      setValidationError('Account Number is required.');
      return;
    }
    if (!primaryContactName.trim()) {
      setValidationError('Primary Contact Name is required.');
      return;
    }
    if (!email.trim()) {
      setValidationError('Email is required.');
      return;
    }
    if (!officePhone.trim()) {
      setValidationError('Office Phone is required.');
      return;
    }
    if (!emergencyPhone.trim()) {
      setValidationError('24/7 Out-of-Hours Emergency Number is required.');
      return;
    }

    const payload: ContractorSupplier = {
      id: targetContractor ? targetContractor.id : `CON-${Date.now().toString(36).toUpperCase()}`,
      companyName: companyName.trim(),
      tradeCategory: tradeCategory.trim(),
      accountNumber: accountNumber.trim().toUpperCase(),
      status,
      primaryContactName: primaryContactName.trim(),
      email: email.trim().toLowerCase(),
      officePhone: officePhone.trim(),
      emergencyPhone: emergencyPhone.trim(),
      address: address.trim() || undefined,
      slaLevel: slaLevel || undefined,
      insuranceExpiry: insuranceExpiry || undefined,
      contractRenewalDate: contractRenewalDate || undefined,
      notes: notes.trim() || undefined,
      createdAt: targetContractor?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setPendingPayload(payload);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmContractorSave = () => {
    setIsConfirmModalOpen(false);
    if (pendingPayload) {
      onSave(pendingPayload);
    }
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contractor-modal-title"
    >
      <div 
        id="contractor-modal-container"
        className="bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 rounded-xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-150 overflow-hidden"
      >
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b-2 border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-700 text-white">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 id="contractor-modal-title" className="text-base font-black uppercase tracking-wider">
                {targetContractor ? `Edit Contractor & Supplier: ${targetContractor.companyName}` : 'Register New Contractor / Supplier'}
              </h2>
              <p className="text-[11px] text-slate-300 font-medium">
                Estates CAFM Approved Contractor Network
              </p>
            </div>
          </div>
          <button
            id="close-contractor-modal-btn"
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {validationError && (
            <div 
              id="contractor-validation-error"
              className="p-3 bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-800 text-red-800 dark:text-red-300 rounded-lg text-xs font-bold flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Section 1: Company Profile */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b-2 border-slate-100 dark:border-slate-800 pb-2">
              <Building2 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300">
                Company Profile
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Company Name */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Company Name *
                </label>
                <input
                  id="contractor-company-name-input"
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Apex HVAC & Refrigeration Ltd"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                />
              </div>

              {/* Trade / Category */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase">
                    Trade / Category *
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCustomTrade(!isCustomTrade)}
                    className="text-[10px] font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 underline uppercase cursor-pointer"
                  >
                    {isCustomTrade ? '← Preset Trades' : '+ Custom Trade'}
                  </button>
                </div>

                {isCustomTrade ? (
                  <input
                    id="contractor-trade-custom-input"
                    type="text"
                    required
                    value={tradeCategory}
                    onChange={(e) => setTradeCategory(e.target.value)}
                    placeholder="e.g. Acoustic & Soundproofing"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                ) : (
                  <select
                    id="contractor-trade-select"
                    value={tradeCategory}
                    onChange={(e) => setTradeCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                  >
                    {STANDARD_TRADES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Account Number */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Account Number / Vendor Ref *
                </label>
                <div className="relative">
                  <Hash className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                  <input
                    id="contractor-account-number-input"
                    type="text"
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.toUpperCase())}
                    placeholder="GC-CON-HVAC-002"
                    className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Contractor Status *
                </label>
                <select
                  id="contractor-status-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ContractorStatus)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold uppercase focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                >
                  <option value="Active">Active (Approved for Dispatch &amp; PPM)</option>
                  <option value="Inactive">Inactive (Dormant / Contract Ended)</option>
                  <option value="Suspended">Suspended (Under Review / Compliance Hold)</option>
                </select>
              </div>

              {/* SLA Level */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Service Level Agreement (SLA)
                </label>
                <select
                  id="contractor-sla-select"
                  value={slaLevel}
                  onChange={(e) => setSlaLevel(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none cursor-pointer"
                >
                  {SLA_OPTIONS.map((sla) => (
                    <option key={sla} value={sla}>
                      {sla}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Contact Information */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b-2 border-slate-100 dark:border-slate-800 pb-2">
              <PhoneCall className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300">
                Contact Information &amp; Emergency Escalation
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Primary Contact Name */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Primary Contact Name *
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                  <input
                    id="contractor-primary-contact-input"
                    type="text"
                    required
                    value={primaryContactName}
                    onChange={(e) => setPrimaryContactName(e.target.value)}
                    placeholder="e.g. Sarah Jenkins"
                    className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                  <input
                    id="contractor-email-input"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="helpdesk@contractor.co.uk"
                    className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-medium focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* Office Phone */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Office Phone Number *
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                  <input
                    id="contractor-office-phone-input"
                    type="tel"
                    required
                    value={officePhone}
                    onChange={(e) => setOfficePhone(e.target.value)}
                    placeholder="+44 20 7946 0432"
                    className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono text-xs font-bold focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* 24/7 Out-of-Hours Emergency Number */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-black tracking-wider text-red-700 dark:text-red-400 uppercase">
                    24/7 Out-of-Hours Emergency Number *
                  </label>
                  <span className="text-[10px] font-black uppercase px-1.5 py-0.2 rounded bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800">
                    High Priority
                  </span>
                </div>
                <div className="relative">
                  <PhoneCall className="w-3.5 h-3.5 text-red-600 dark:text-red-400 absolute left-3 top-2.5" />
                  <input
                    id="contractor-emergency-phone-input"
                    type="tel"
                    required
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    placeholder="+44 800 442 9911"
                    className="w-full pl-8 pr-3 py-2 bg-red-50/40 dark:bg-red-950/40 border-2 border-red-300 dark:border-red-800 focus:border-red-600 dark:focus:border-red-500 rounded-lg text-red-950 dark:text-red-200 placeholder:text-red-400 dark:placeholder:text-red-400/60 font-mono text-xs font-black outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Operational & Compliance Details */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b-2 border-slate-100 dark:border-slate-800 pb-2">
              <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300">
                Operational &amp; Compliance Details
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Address */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Registered Depot / Office Address
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
                  <input
                    id="contractor-address-input"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Unit / Street, Postal Area, London, Postcode"
                    className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-medium focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* Insurance Expiry */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Public Liability Insurance Expiry
                </label>
                <input
                  id="contractor-insurance-input"
                  type="date"
                  value={insuranceExpiry}
                  onChange={(e) => setInsuranceExpiry(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-medium focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                />
              </div>

              {/* Contract Renewal Date */}
              <div>
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Contract Agreement Renewal Date
                </label>
                <input
                  id="contractor-renewal-input"
                  type="date"
                  value={contractRenewalDate}
                  onChange={(e) => setContractRenewalDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 text-xs font-medium focus:border-blue-700 dark:focus:border-blue-500 outline-none"
                />
              </div>

              {/* Notes / Scope of Works */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-black tracking-wider text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Scope of Works, Accreditations &amp; Duty Notes
                </label>
                <textarea
                  id="contractor-notes-input"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Details regarding certifications (e.g. Gas Safe, NICEIC, REFCOM, BPCA, BS EN 795) and operational coverage notes..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs font-medium focus:border-blue-700 dark:focus:border-blue-500 outline-none resize-none"
                />
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t-2 border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
            <button
              id="cancel-contractor-modal-btn"
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border-2 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold uppercase transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="save-contractor-modal-btn"
              type="submit"
              className="px-5 py-2 rounded-lg bg-blue-800 hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-black uppercase tracking-wider transition shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{contractorToEdit ? 'Save Changes' : 'Register Contractor'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Reusable Confirmation Dialog for Contractor Persistence */}
      <ConfirmationDialog<ContractorSupplier>
        isOpen={isConfirmModalOpen}
        title={targetContractor ? 'Review & Confirm Contractor Changes' : 'Confirm New Contractor Registration'}
        subtitle={targetContractor ? 'Please review the updated contractor details before saving.' : 'Please review the contractor specifications before registering.'}
        targetLabel={pendingPayload ? `${pendingPayload.companyName} (${pendingPayload.tradeCategory})` : 'Contractor Record'}
        entityType="contractor"
        originalData={targetContractor}
        newData={pendingPayload}
        onConfirm={handleConfirmContractorSave}
        onCancel={() => setIsConfirmModalOpen(false)}
        confirmLabel={targetContractor ? 'YES, Apply Changes' : 'Confirm & Register Contractor'}
        cancelLabel="NO, Return to Form"
      />
    </div>
  );
};
