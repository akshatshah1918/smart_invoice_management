import React from 'react';
import { motion } from 'framer-motion';

type Props = {
  label: string;
  value: number | string;
  color?: string;
  gradient?: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
};

export const KpiCard: React.FC<Props> = ({ label, value, color = '#6366f1', gradient, icon, children }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, shadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)' }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className="rounded-2xl p-6 bg-white border border-slate-100 shadow-sm cursor-default h-full flex flex-col justify-center min-h-[120px] relative overflow-hidden group"
    >
      <div className="absolute top-0 right-0 w-24 h-24 -mr-6 -mt-6 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity duration-500">
        <div style={{ color }} className="scale-[3]">
          {icon}
        </div>
      </div>

      <div className="flex items-center gap-4 relative z-10">
        {icon && (
          <div
            className="flex items-center justify-center w-12 h-12 rounded-2xl shrink-0 transition-transform group-hover:scale-110 duration-300 shadow-sm"
            style={{ background: gradient || `${color}15`, color }}
          >
            {icon}
          </div>
        )}
        <div className="flex flex-col gap-1 overflow-hidden min-w-0">
          <span className="text-2xl font-black text-slate-800 tracking-tight leading-none truncate block">
            {value}
          </span>
          <span className="text-xs font-bold uppercase tracking-widest text-slate-400 leading-tight">
            {label}
          </span>
          {children && <div className="mt-1">{children}</div>}
        </div>
      </div>
    </motion.div>
  );
};

