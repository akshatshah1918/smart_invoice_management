import React from 'react';
import { Modal } from './Modal';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
};

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onClose
}) => {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      {description && <p className="text-sm text-slate-500 mb-4">{description}</p>}
      <div className="flex justify-end gap-2 mt-4">
        <button
          onClick={onClose}
          className="px-3 py-1.5 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          {cancelLabel}
        </button>
        <button
          onClick={onConfirm}
          className="px-3 py-1.5 rounded-lg text-sm bg-red-500 text-white hover:bg-red-600"
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
};

