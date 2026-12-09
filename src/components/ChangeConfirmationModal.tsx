import React from 'react';
import { ConfirmationDialog, FieldChangeDiff } from './ConfirmationDialog';

export type { FieldChangeDiff };

export interface ChangeConfirmationModalProps {
  isOpen: boolean;
  title?: string;
  subtitle?: string;
  targetLabel: string;
  changes: FieldChangeDiff[];
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
}

export const ChangeConfirmationModal: React.FC<ChangeConfirmationModalProps> = ({
  isOpen,
  title,
  subtitle,
  targetLabel,
  changes,
  onConfirm,
  onCancel,
  confirmLabel,
  cancelLabel,
  isDestructive = false,
}) => {
  return (
    <ConfirmationDialog
      isOpen={isOpen}
      title={title}
      subtitle={subtitle}
      targetLabel={targetLabel}
      changes={changes}
      onConfirm={onConfirm}
      onCancel={onCancel}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      isDestructive={isDestructive}
    />
  );
};

export default ChangeConfirmationModal;
