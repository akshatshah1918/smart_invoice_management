import React from 'react';
import { motion } from 'framer-motion';

type Props = {
  label: string;
  value: number | string;
  gradient: string;
};

export const KpiCard: React.FC<Props> = ({ label, value, gradient }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl p-[1px] shadow-sm"
      style={{ backgroundImage: gradient }}
    >
      <div className="bg-white rounded-2xl p-4 flex flex-col gap-2">
        <span className="text-xs uppercase tracking-wide text-slate-400">{label}</span>
        <span className="text-2xl font-semibold text-slate-900">{value}</span>
      </div>
    </motion.div>
  );
};

