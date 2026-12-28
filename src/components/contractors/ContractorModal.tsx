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
  MapPin,
  Check,
  Hash,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { ConfirmationDialog } from '../ConfirmationDialog';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import {
  resolvePrimaryContractorContract,
  syncContractorWithContracts,
} from '../../utils/contractorContracts';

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

const INPUT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors';

const SELECT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors cursor-pointer';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';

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
  const [contractStartDate, setContractStartDate] = useState('');
  const [contractEndDate, setContractEndDate] = useState('');
  const [notes, setNotes] = useState('');

  const [validationError, setValidationError] = useState('');
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<ContractorSupplier | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);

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
      const primary = resolvePrimaryContractorContract(targetContractor);
      setContractStartDate(
        primary?.contract.startDate || targetContractor.contractStartDate || ''
      );
      setContractEndDate(
        primary?.contract.endDate ||
          targetContractor.contractEndDate ||
          targetContractor.contractRenewalDate ||
          ''
      );
      setNotes(targetContractor.notes || '');
    } else {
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
      setContractStartDate('');
      setContractEndDate('');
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
    if (contractStartDate && contractEndDate && contractEndDate < contractStartDate) {
      setValidationError('Contract End Date cannot be earlier than the Contract Start Date.');
      return;
    }

    const basePayload: ContractorSupplier = {
      ...(targetContractor || {}),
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
      contractStartDate: contractStartDate || undefined,
      contractEndDate: contractEndDate || undefined,
      contractRenewalDate: contractEndDate || undefined,
      notes: notes.trim() || undefined,
      createdAt: targetContractor?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Keep contracts array aligned with primary dates edited here
    let payload = basePayload;
    const existingContracts = Array.isArray(targetContractor?.contracts)
      ? [...targetContractor.contracts]
      : [];

    if (existingContracts.length > 0) {
      const primaryIdx = existingContracts.findIndex(
        (c) => c.status !== 'Renewed' && c.isPrimary
      );
      const fallbackIdx =
        primaryIdx >= 0
          ? primaryIdx
          : existingContracts.findIndex((c) => c.status !== 'Renewed');
      if (fallbackIdx >= 0 && (contractStartDate || contractEndDate)) {
        existingContracts[fallbackIdx] = {
          ...existingContracts[fallbackIdx],
          startDate: contractStartDate || existingContracts[fallbackIdx].startDate,
          endDate: contractEndDate || null,
          updatedAt: new Date().toISOString(),
        };
        payload = syncContractorWithContracts(basePayload, existingContracts);
      } else {
        payload.contracts = existingContracts;
      }
    } else if (contractStartDate) {
      const nowIso = new Date().toISOString();
      payload = syncContractorWithContracts(basePayload, [
        {
          contractId: `CTR-${Date.now().toString(36).toUpperCase()}`,
          contractRef: `SLA-${accountNumber.trim().toUpperCase()}`,
          title: `${tradeCategory.trim() || 'Maintenance'} Service Agreement`,
          startDate: contractStartDate,
          endDate: contractEndDate || null,
          status: 'Active',
          scopeSummary: slaLevel || undefined,
          isPrimary: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ]);
    }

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
    <>
      <SlideOverDrawer
        panelId="contractor-modal-container"
        size="3xl"
        isMaximized={isMaximized}
        closeOnEscape={!isConfirmModalOpen}
        ariaLabelledBy="contractor-modal-title"
        onClose={onClose}
      >
        {/* Unified Dark Drawer Header */}
        <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 sm:px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center shrink-0 mt-0.5">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400">
                  <span className="font-semibold text-blue-300">
                    {accountNumber || 'NEW VENDOR'}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="font-sans font-medium text-slate-300">
                    {tradeCategory || 'Contractor'}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="font-sans">Approved Contractor Network</span>
                </div>
                <h2
                  id="contractor-modal-title"
                  className="text-base font-bold tracking-tight text-white leading-snug break-words"
                >
                  {targetContractor
                    ? `Edit Contractor: ${targetContractor.companyName}`
                    : 'Register New Contractor / Supplier'}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsMaximized(!isMaximized)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
                aria-label={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
              >
                {isMaximized ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              <button
                id="close-contractor-modal-btn"
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Close"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Form Container: Scrollable Content + Sticky Footer */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-6 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
            {validationError && (
              <div
                id="contractor-validation-error"
                className="px-3.5 py-2.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 rounded-xl text-xs font-semibold flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Section 1: Company Profile */}
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Company Profile</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Vendor identity, trade discipline, contract status, and response SLA.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Company Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="contractor-company-name-input"
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Apex HVAC & Refrigeration Ltd"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS}>
                      Trade / Category <span className="text-rose-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCustomTrade(!isCustomTrade)}
                      className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                    >
                      {isCustomTrade ? 'Choose preset' : '+ Custom'}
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
                      className={INPUT_CLASS}
                    />
                  ) : (
                    <select
                      id="contractor-trade-select"
                      value={tradeCategory}
                      onChange={(e) => setTradeCategory(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      {STANDARD_TRADES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Account Number / Vendor Ref <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="contractor-account-number-input"
                      type="text"
                      required
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value.toUpperCase())}
                      placeholder="GC-CON-HVAC-002"
                      className={`${INPUT_CLASS} pl-8 font-mono font-semibold uppercase`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Contractor Status <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="contractor-status-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ContractorStatus)}
                    className={SELECT_CLASS}
                  >
                    <option value="Active">Active (Approved for Dispatch &amp; PPM)</option>
                    <option value="Inactive">Inactive (Dormant / Contract Ended)</option>
                    <option value="Suspended">Suspended (Under Review / Compliance Hold)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Service Level Agreement (SLA)</label>
                  <select
                    id="contractor-sla-select"
                    value={slaLevel}
                    onChange={(e) => setSlaLevel(e.target.value)}
                    className={SELECT_CLASS}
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
            <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <PhoneCall className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Contact Information &amp; Emergency Escalation</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Primary account contact, office line, and 24/7 out-of-hours dispatch number.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Primary Contact Name <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="contractor-primary-contact-input"
                      type="text"
                      required
                      value={primaryContactName}
                      onChange={(e) => setPrimaryContactName(e.target.value)}
                      placeholder="e.g. Sarah Jenkins"
                      className={`${INPUT_CLASS} pl-8`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Email Address <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="contractor-email-input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="helpdesk@contractor.co.uk"
                      className={`${INPUT_CLASS} pl-8`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Office Phone Number <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="contractor-office-phone-input"
                      type="tel"
                      required
                      value={officePhone}
                      onChange={(e) => setOfficePhone(e.target.value)}
                      placeholder="+44 20 7946 0432"
                      className={`${INPUT_CLASS} pl-8 font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-rose-700 dark:text-rose-400">
                      24/7 Emergency Number <span className="text-rose-600">*</span>
                    </label>
                    <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      Out-of-hours line
                    </span>
                  </div>
                  <div className="relative">
                    <PhoneCall className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="contractor-emergency-phone-input"
                      type="tel"
                      required
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      placeholder="+44 800 442 9911"
                      className={`${INPUT_CLASS} pl-8 font-mono tabular-nums border-rose-300 dark:border-rose-800 bg-rose-50/35 dark:bg-rose-950/25`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Operational & Compliance Details */}
            <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Operational &amp; Compliance Details</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Depot address, public liability insurance expiry, renewal date, and accreditations.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className={LABEL_CLASS}>Registered Depot / Office Address</label>
                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="contractor-address-input"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Unit / Street, Postal Area, London, Postcode"
                      className={`${INPUT_CLASS} pl-8`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Public Liability Insurance Expiry</label>
                  <input
                    id="contractor-insurance-input"
                    type="date"
                    value={insuranceExpiry}
                    onChange={(e) => setInsuranceExpiry(e.target.value)}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Contract Start Date</label>
                  <input
                    id="contractor-contract-start-input"
                    type="date"
                    value={contractStartDate}
                    onChange={(e) => {
                      setContractStartDate(e.target.value);
                      if (validationError) setValidationError('');
                    }}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Contract End / Renewal Date</label>
                  <input
                    id="contractor-renewal-input"
                    type="date"
                    value={contractEndDate}
                    onChange={(e) => {
                      setContractEndDate(e.target.value);
                      if (validationError) setValidationError('');
                    }}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Leave blank for rolling agreements (&ldquo;No end date set&rdquo;). Multiple
                    contracts and renewals can be managed in the Contractor Passport.
                  </p>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Scope of Works, Accreditations &amp; Duty Notes
                  </label>
                  <textarea
                    id="contractor-notes-input"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Details regarding certifications (e.g. Gas Safe, NICEIC, REFCOM, BPCA) and site access notes..."
                    className={`${INPUT_CLASS} resize-none`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Action Footer — matching CAFM Editor */}
          <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75">
            <div className="flex items-center justify-end gap-2">
              <button
                id="cancel-contractor-modal-btn"
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                id="save-contractor-modal-btn"
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <Check className="w-4 h-4" />
                <span>{targetContractor ? 'Save Changes' : 'Register Contractor'}</span>
              </button>
            </div>
          </footer>
        </form>
      </SlideOverDrawer>

      <ConfirmationDialog<ContractorSupplier>
        isOpen={isConfirmModalOpen}
        title={
          targetContractor
            ? 'Review & Confirm Contractor Changes'
            : 'Confirm New Contractor Registration'
        }
        subtitle={
          targetContractor
            ? 'Please review the updated contractor details before saving.'
            : 'Please review the contractor specifications before registering.'
        }
        targetLabel={
          pendingPayload
            ? `${pendingPayload.companyName} (${pendingPayload.tradeCategory})`
            : 'Contractor Record'
        }
        entityType="contractor"
        originalData={targetContractor}
        newData={pendingPayload}
        onConfirm={handleConfirmContractorSave}
        onCancel={() => setIsConfirmModalOpen(false)}
        confirmLabel={targetContractor ? 'YES, Apply Changes' : 'Confirm & Register Contractor'}
        cancelLabel="NO, Return to Form"
      />
    </>
  );
};
