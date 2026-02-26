import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

type ModalProps = {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  size?: 'sm' | 'lg';
  headerClassName?: string;
};

export const Modal: React.FC<ModalProps> = ({
  open,
  title,
  subtitle,
  onClose,
  children,
  size = 'sm',
  headerClassName,
}) => {
  const widthClass = size === 'lg' ? 'max-w-[850px]' : 'max-w-lg';
  const defaultHeader = 'px-5 py-4 border-b border-slate-100 shrink-0';
  const headerCls = headerClassName
    ? `px-5 py-4 shrink-0 ${headerClassName}`
    : defaultHeader;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/30 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className={`bg-white rounded-xl shadow-lg w-full ${widthClass} flex flex-col`}
            style={{ maxHeight: '90vh' }}
          >
            <div className={`flex items-start justify-between ${headerCls}`}>
              <div>
                <h2
                  className={`text-base font-semibold ${headerClassName ? 'text-white' : 'text-slate-800'
                    }`}
                >
                  {title}
                </h2>
                {subtitle && (
                  <p
                    className={`text-xs mt-0.5 ${headerClassName ? 'text-white/80' : 'text-slate-400'
                      }`}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                onClick={onClose}
                className={`text-sm mt-0.5 ${headerClassName
                    ? 'text-white/70 hover:text-white'
                    : 'text-slate-400 hover:text-slate-600'
                  }`}
              >
                ✕
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4 flex-1">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
