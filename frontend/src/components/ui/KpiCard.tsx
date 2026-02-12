import React from 'react';
import { motion } from 'framer-motion';

type Props = {
  label: string;
  value: number | string;
  gradient: string;
  icon?: React.ReactNode;
};

export const KpiCard: React.FC<Props> = ({ label, value, gradient, icon }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className="rounded-2xl p-4 shadow-lg cursor-default h-full flex flex-col justify-center min-h-[100px]"
      style={{ backgroundImage: gradient }}
    >
      <div className="flex items-start gap-3">
        {icon && (
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm text-white shrink-0 mt-0.5">
            {icon}
          </div>
        )}
        <div className="flex flex-col gap-0.5 overflow-hidden min-w-0">
          <span className="text-2xl font-bold text-white tracking-tight leading-none truncate block">
            {value}
          </span>
          <span className="text-[8px] font-medium uppercase tracking-wide text-white/90 leading-tight whitespace-normal line-clamp-2 break-words">
            {label}
          </span>
        </div>
      </div>
    </motion.div>
  );
};
