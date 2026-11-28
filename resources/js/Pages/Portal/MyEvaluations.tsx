import React from 'react';
import { Head } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Award, Calendar, CheckCircle2, UserCheck } from 'lucide-react';

interface EvaluationSummary {
    id: string;
    evaluation_period: string;
    evaluation_date: string | null;
    overall_score: number;
    grade: string | null;
    status: string;
    hod_comments: string | null;
    hr_comments: string | null;
    evaluator_name: string | null;
    hr_reviewer_name: string | null;
}

interface Props {
    employee: {
        id: string;
        emp_no: string;
        full_name: string;
        department_name?: string | null;
        designation_name?: string | null;
    } | null;
    evaluations: EvaluationSummary[];
}

export default function MyEvaluations({ employee, evaluations }: Props) {
    return (
        <AuthenticatedLayout title="My Performance Appraisals">
            <Head title="My Performance Appraisals" />

            <div className="space-y-6 max-w-6xl mx-auto pb-12">
                <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                            <Award className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-white">My Performance Appraisals</h1>
                            <p className="text-xs text-slate-400">
                                {employee ? `${employee.full_name} (${employee.emp_no}) — ${employee.department_name ?? 'General'}` : 'Personal KPI & appraisal records'}
                            </p>
                        </div>
                    </div>
                </div>

                {evaluations.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {evaluations.map((item) => (
                            <div key={item.id} className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3 shadow-lg">
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <span className="text-sm font-bold text-white">{item.evaluation_period}</span>
                                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                                            <Calendar className="w-3.5 h-3.5" />
                                            <span>{item.evaluation_date ?? 'N/A'}</span>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-xl font-extrabold text-amber-400">{item.overall_score.toFixed(1)}</div>
                                        <div className="text-[10px] font-semibold uppercase text-slate-400">
                                            Grade {item.grade ?? 'N/A'}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 text-[11px]">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                        <CheckCircle2 className="w-3 h-3" />
                                        {item.status}
                                    </span>
                                    {item.evaluator_name && (
                                        <span className="inline-flex items-center gap-1 text-slate-400">
                                            <UserCheck className="w-3.5 h-3.5" />
                                            Reviewer: {item.evaluator_name}
                                        </span>
                                    )}
                                </div>

                                {item.hod_comments && (
                                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs text-slate-300">
                                        <span className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">HOD Feedback</span>
                                        {item.hod_comments}
                                    </div>
                                )}

                                {item.hr_comments && (
                                    <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs text-slate-300">
                                        <span className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">HR Sign-off Notes</span>
                                        {item.hr_comments}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="p-10 text-center rounded-2xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400">
                        No confirmed performance evaluations have been published for your profile yet.
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
