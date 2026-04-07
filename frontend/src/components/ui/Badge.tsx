import React from 'react';

type BadgeVariant = 'purple' | 'blue' | 'green' | 'gray' | 'red' | 'amber';

type Props = {
    label: string;
    variant: BadgeVariant;
};

const variantStyles: Record<BadgeVariant, string> = {
    purple: 'bg-purple-100 text-purple-700 ring-purple-300',
    blue: 'bg-blue-100 text-blue-700 ring-blue-300',
    green: 'bg-emerald-100 text-emerald-700 ring-emerald-300',
    gray: 'bg-slate-100 text-slate-600 ring-slate-300',
    red: 'bg-red-100 text-red-700 ring-red-300',
    amber: 'bg-amber-100 text-amber-700 ring-amber-300',
};

export const Badge: React.FC<Props> = ({ label, variant }) => {
    return (
        <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${variantStyles[variant]}`}
        >
            {label}
        </span>
    );
};
