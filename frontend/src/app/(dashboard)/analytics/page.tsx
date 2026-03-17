"use client";

import { useEffect, useState, useRef } from "react";
import { api } from "@/services/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Loader2, TrendingUp, TrendingDown, Users, Stethoscope, Pill, Activity,
    Package, DollarSign, AlertTriangle, Calendar, FlaskConical, ArrowUpRight,
    ArrowDownRight, Clock, Download, UserCheck, UserX
} from "lucide-react";
import {
    BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart, Legend
} from "recharts";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16"];
const SOFT_COLORS = ["#93c5fd", "#6ee7b7", "#fcd34d", "#fca5a5", "#c4b5fd", "#f9a8d4"];

export default function AnalyticsPage() {
    const [patientTrends, setPatientTrends] = useState<any[]>([]);
    const [queueStats, setQueueStats] = useState<any>(null);
    const [topMeds, setTopMeds] = useState<any[]>([]);
    const [doctorPerf, setDoctorPerf] = useState<any[]>([]);
    const [demographics, setDemographics] = useState<any>(null);
    const [revenue, setRevenue] = useState<any>(null);
    const [inventoryHealth, setInventoryHealth] = useState<any>(null);
    const [appointmentStats, setAppointmentStats] = useState<any>(null);
    const [labAnalytics, setLabAnalytics] = useState<any>(null);
    const [revisits, setRevisits] = useState<any[]>([]);
    const [todayStats, setTodayStats] = useState<any>(null);
    const [monthComp, setMonthComp] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchAll = async () => {
            try {
                const [pt, qs, tm, dp, dem, rev, inv, appt, lab, rvis, today, mc] = await Promise.all([
                    api.get("/api/analytics/patient-trends").catch(() => ({ data: { data: [] } })),
                    api.get("/api/analytics/queue-stats").catch(() => ({ data: { daily: [], hourly: [], summary: {} } })),
                    api.get("/api/analytics/top-medicines").catch(() => ({ data: { data: [] } })),
                    api.get("/api/analytics/doctor-performance").catch(() => ({ data: { data: [] } })),
                    api.get("/api/analytics/demographics").catch(() => ({ data: { age: [], gender: [] } })),
                    api.get("/api/analytics/revenue").catch(() => ({ data: { data: [], total_revenue: 0 } })),
                    api.get("/api/analytics/inventory-health").catch(() => ({ data: { low_stock: [], expiring_soon: [], by_category: [], total_items: 0 } })),
                    api.get("/api/analytics/appointment-stats").catch(() => ({ data: { summary: {}, busiest_days: [], status_breakdown: [] } })),
                    api.get("/api/analytics/lab-analytics").catch(() => ({ data: { top_tests: [], summary: {}, status_breakdown: [] } })),
                    api.get("/api/analytics/patient-revisits").catch(() => ({ data: { data: [] } })),
                    api.get("/api/analytics/today").catch(() => ({ data: {} })),
                    api.get("/api/analytics/month-comparison").catch(() => ({ data: { metrics: {} } })),
                ]);
                setPatientTrends(pt.data.data || []);
                setQueueStats(qs.data);
                setTopMeds(tm.data.data || []);
                setDoctorPerf(dp.data.data || []);
                setDemographics(dem.data);
                setRevenue(rev.data);
                setInventoryHealth(inv.data);
                setAppointmentStats(appt.data);
                setLabAnalytics(lab.data);
                setRevisits(rvis.data.data || []);
                setTodayStats(today.data);
                setMonthComp(mc.data.metrics || {});
            } catch (error) {
                console.error("Failed to fetch analytics:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchAll();
    }, []);

    const GrowthBadge = ({ value }: { value: number }) => {
        if (value > 0) return (
            <span className="inline-flex items-center text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                <ArrowUpRight className="h-3 w-3 mr-0.5" />{value}%
            </span>
        );
        if (value < 0) return (
            <span className="inline-flex items-center text-xs font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                <ArrowDownRight className="h-3 w-3 mr-0.5" />{Math.abs(value)}%
            </span>
        );
        return <span className="text-xs text-slate-400">—</span>;
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="text-center space-y-3">
                    <Loader2 className="h-10 w-10 animate-spin text-blue-600 mx-auto" />
                    <p className="text-slate-500 font-medium">Loading analytics...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
                        <Activity className="h-8 w-8 text-blue-600" />
                        Data Analytics
                    </h1>
                    <p className="text-slate-500 mt-1">Hospital performance insights and operational metrics.</p>
                </div>
            </div>

            {/* ─── TODAY'S LIVE STATS ─── */}
            {todayStats && (
                <Card className="border-blue-200 bg-gradient-to-r from-blue-50/50 to-indigo-50/30 shadow-sm">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Clock className="h-5 w-5 text-blue-600" />
                            Today&apos;s Live Stats
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                            {[
                                { label: "New Patients", value: todayStats.patients_registered, color: "text-blue-700" },
                                { label: "Queue Total", value: todayStats.queue_total, color: "text-slate-700" },
                                { label: "Completed", value: todayStats.consultations_completed, color: "text-emerald-700" },
                                { label: "In Progress", value: todayStats.currently_in_progress, color: "text-amber-700" },
                                { label: "Waiting", value: todayStats.currently_waiting, color: "text-orange-700" },
                                { label: "Rx Orders", value: todayStats.pharmacy_orders, color: "text-violet-700" },
                                { label: "Lab Requests", value: todayStats.lab_requests, color: "text-cyan-700" },
                                { label: "Revenue", value: `₹${todayStats.revenue || 0}`, color: "text-green-700" },
                            ].map((s, i) => (
                                <div key={i} className="bg-white/80 rounded-xl p-3 text-center border border-slate-100">
                                    <p className={`text-2xl font-bold ${s.color}`}>{s.value ?? 0}</p>
                                    <p className="text-xs text-slate-500 mt-1">{s.label}</p>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* ─── MONTH-OVER-MONTH COMPARISON ─── */}
            {monthComp && Object.keys(monthComp).length > 0 && (
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <TrendingUp className="h-5 w-5 text-emerald-600" />
                            This Month vs Last Month
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                            {[
                                { key: "patients", label: "Patients", icon: Users, color: "blue" },
                                { key: "queue", label: "Consultations", icon: Stethoscope, color: "emerald" },
                                { key: "revenue", label: "Revenue", icon: DollarSign, color: "green" },
                                { key: "pharmacy_orders", label: "Rx Orders", icon: Pill, color: "violet" },
                                { key: "lab_requests", label: "Lab Requests", icon: FlaskConical, color: "cyan" },
                            ].map((m) => {
                                const data = monthComp[m.key];
                                if (!data) return null;
                                return (
                                    <div key={m.key} className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                                        <div className="flex items-center justify-between mb-2">
                                            <m.icon className={`h-4 w-4 text-${m.color}-600`} />
                                            <GrowthBadge value={data.growth} />
                                        </div>
                                        <p className="text-xs text-slate-500">{m.label}</p>
                                        <div className="flex items-baseline gap-2 mt-1">
                                            <span className="text-xl font-bold text-slate-900">
                                                {m.key === "revenue" ? `₹${data.this_month}` : data.this_month}
                                            </span>
                                            <span className="text-xs text-slate-400">
                                                vs {m.key === "revenue" ? `₹${data.last_month}` : data.last_month}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* ─── ROW: Patient Trends + Peak Hours ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Users className="h-5 w-5 text-blue-600" />Patient Registrations
                        </CardTitle>
                        <CardDescription>Monthly trend</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {patientTrends.length > 0 ? (
                            <ResponsiveContainer width="100%" height={260}>
                                <AreaChart data={patientTrends}>
                                    <defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient></defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis dataKey="month" fontSize={12} tick={{ fill: "#64748b" }} />
                                    <YAxis fontSize={12} tick={{ fill: "#64748b" }} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                    <Area type="monotone" dataKey="patients" stroke="#3b82f6" strokeWidth={2.5} fill="url(#pg)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[260px] text-slate-400">No data yet</div>}
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Activity className="h-5 w-5 text-emerald-600" />Peak Hours
                        </CardTitle>
                        <CardDescription>Busiest times (last 30 days)</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {queueStats?.hourly?.length > 0 ? (
                            <ResponsiveContainer width="100%" height={260}>
                                <BarChart data={queueStats.hourly}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis dataKey="hour" fontSize={11} tick={{ fill: "#64748b" }} />
                                    <YAxis fontSize={12} tick={{ fill: "#64748b" }} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                    <Bar dataKey="patients" fill="#10b981" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[260px] text-slate-400">No data yet</div>}
                    </CardContent>
                </Card>
            </div>

            {/* ─── ROW: Appointment Stats + Busiest Days ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Calendar className="h-5 w-5 text-indigo-600" />Appointment Overview
                        </CardTitle>
                        <CardDescription>Completion rate, no-shows, cancellations</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                            {[
                                { label: "Total", value: appointmentStats?.summary?.total || 0, bg: "bg-slate-50" },
                                { label: "Completed", value: appointmentStats?.summary?.completed || 0, bg: "bg-emerald-50" },
                                { label: "Cancelled", value: appointmentStats?.summary?.cancelled || 0, bg: "bg-red-50" },
                                { label: "No-Show", value: appointmentStats?.summary?.no_show || 0, bg: "bg-amber-50" },
                            ].map((s, i) => (
                                <div key={i} className={`${s.bg} rounded-xl p-3 text-center border border-slate-100`}>
                                    <p className="text-xl font-bold text-slate-800">{s.value}</p>
                                    <p className="text-xs text-slate-500">{s.label}</p>
                                </div>
                            ))}
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                            <div className="flex items-center gap-1.5">
                                <UserCheck className="h-4 w-4 text-emerald-600" />
                                <span className="text-slate-600">Completion:</span>
                                <span className="font-bold text-emerald-700">{appointmentStats?.summary?.completion_rate || 0}%</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <UserX className="h-4 w-4 text-red-500" />
                                <span className="text-slate-600">No-Show:</span>
                                <span className="font-bold text-red-600">{appointmentStats?.summary?.no_show_rate || 0}%</span>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Calendar className="h-5 w-5 text-amber-600" />Busiest Days
                        </CardTitle>
                        <CardDescription>Appointments by day of week</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {appointmentStats?.busiest_days?.length > 0 ? (
                            <ResponsiveContainer width="100%" height={220}>
                                <BarChart data={appointmentStats.busiest_days}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis dataKey="day" fontSize={12} tick={{ fill: "#64748b" }} />
                                    <YAxis fontSize={12} tick={{ fill: "#64748b" }} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                    <Bar dataKey="appointments" radius={[6, 6, 0, 0]}>
                                        {appointmentStats.busiest_days.map((_: any, i: number) => (
                                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[220px] text-slate-400">No appointment data yet</div>}
                    </CardContent>
                </Card>
            </div>

            {/* ─── ROW: Doctor Performance + Top Medicines ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Stethoscope className="h-5 w-5 text-violet-600" />Doctor Performance
                        </CardTitle>
                        <CardDescription>Consultations per doctor (30 days)</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {doctorPerf.length > 0 ? (
                            <ResponsiveContainer width="100%" height={260}>
                                <BarChart data={doctorPerf} layout="vertical">
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis type="number" fontSize={12} tick={{ fill: "#64748b" }} />
                                    <YAxis dataKey="doctor" type="category" fontSize={12} tick={{ fill: "#64748b" }} width={120} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                    <Bar dataKey="consultations" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[260px] text-slate-400">No data yet</div>}
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Pill className="h-5 w-5 text-amber-600" />Top Prescribed Medicines
                        </CardTitle>
                        <CardDescription>Most frequently ordered</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {topMeds.length > 0 ? (
                            <ResponsiveContainer width="100%" height={260}>
                                <BarChart data={topMeds} layout="vertical">
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis type="number" fontSize={12} tick={{ fill: "#64748b" }} />
                                    <YAxis dataKey="medicine" type="category" fontSize={11} tick={{ fill: "#64748b" }} width={120} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                    <Bar dataKey="orders" fill="#f59e0b" radius={[0, 6, 6, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[260px] text-slate-400">No data yet</div>}
                    </CardContent>
                </Card>
            </div>

            {/* ─── ROW: Lab Analytics + New vs Returning ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <FlaskConical className="h-5 w-5 text-cyan-600" />Lab Analytics
                        </CardTitle>
                        <CardDescription>Top requested tests and completion rate</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-3 gap-3 mb-4">
                            <div className="bg-slate-50 rounded-xl p-3 text-center border">
                                <p className="text-xl font-bold text-slate-800">{labAnalytics?.summary?.total || 0}</p>
                                <p className="text-xs text-slate-500">Total</p>
                            </div>
                            <div className="bg-emerald-50 rounded-xl p-3 text-center border border-emerald-100">
                                <p className="text-xl font-bold text-emerald-700">{labAnalytics?.summary?.completed || 0}</p>
                                <p className="text-xs text-slate-500">Completed</p>
                            </div>
                            <div className="bg-amber-50 rounded-xl p-3 text-center border border-amber-100">
                                <p className="text-xl font-bold text-amber-700">{labAnalytics?.summary?.pending || 0}</p>
                                <p className="text-xs text-slate-500">Pending</p>
                            </div>
                        </div>
                        {labAnalytics?.top_tests?.length > 0 ? (
                            <ResponsiveContainer width="100%" height={180}>
                                <BarChart data={labAnalytics.top_tests} layout="vertical">
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis type="number" fontSize={12} tick={{ fill: "#64748b" }} />
                                    <YAxis dataKey="test" type="category" fontSize={11} tick={{ fill: "#64748b" }} width={120} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                    <Bar dataKey="count" fill="#06b6d4" radius={[0, 6, 6, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[180px] text-slate-400">No lab data yet</div>}
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Users className="h-5 w-5 text-indigo-600" />New vs Returning Patients
                        </CardTitle>
                        <CardDescription>Monthly visitor type breakdown</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {revisits.length > 0 ? (
                            <ResponsiveContainer width="100%" height={260}>
                                <BarChart data={revisits}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis dataKey="month" fontSize={12} tick={{ fill: "#64748b" }} />
                                    <YAxis fontSize={12} tick={{ fill: "#64748b" }} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                    <Legend />
                                    <Bar dataKey="new" name="New Patients" fill="#3b82f6" stackId="a" radius={[0, 0, 0, 0]} />
                                    <Bar dataKey="returning" name="Returning" fill="#10b981" stackId="a" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[260px] text-slate-400">No revisit data yet</div>}
                    </CardContent>
                </Card>
            </div>

            {/* ─── ROW: Demographics ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Users className="h-5 w-5 text-rose-600" />Age Distribution
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {demographics?.age?.some((a: any) => a.count > 0) ? (
                            <ResponsiveContainer width="100%" height={260}>
                                <BarChart data={demographics.age}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis dataKey="group" fontSize={12} tick={{ fill: "#64748b" }} />
                                    <YAxis fontSize={12} tick={{ fill: "#64748b" }} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                                        {demographics.age.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[260px] text-slate-400">No data</div>}
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Users className="h-5 w-5 text-cyan-600" />Gender Distribution
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {demographics?.gender?.length > 0 ? (
                            <ResponsiveContainer width="100%" height={260}>
                                <PieChart>
                                    <Pie data={demographics.gender} dataKey="count" nameKey="gender" cx="50%" cy="50%" outerRadius={95} innerRadius={50} paddingAngle={4}
                                        label={({ gender, percent }) => `${gender} ${(percent * 100).toFixed(0)}%`}>
                                        {demographics.gender.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                    </Pie>
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[260px] text-slate-400">No data</div>}
                    </CardContent>
                </Card>
            </div>

            {/* ─── ROW: Revenue + Daily Queue ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <DollarSign className="h-5 w-5 text-green-600" />Revenue Trend
                        </CardTitle>
                        <CardDescription>Monthly billing • Total: ₹{revenue?.total_revenue?.toLocaleString() || 0}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {revenue?.data?.length > 0 ? (
                            <ResponsiveContainer width="100%" height={260}>
                                <AreaChart data={revenue.data}>
                                    <defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient></defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis dataKey="month" fontSize={12} tick={{ fill: "#64748b" }} />
                                    <YAxis fontSize={12} tick={{ fill: "#64748b" }} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} formatter={(v: any) => [`₹${v}`, "Revenue"]} />
                                    <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={2.5} fill="url(#rg)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[260px] text-slate-400">No data yet</div>}
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Stethoscope className="h-5 w-5 text-blue-600" />Daily Queue Volume
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {queueStats?.daily?.length > 0 ? (
                            <ResponsiveContainer width="100%" height={260}>
                                <LineChart data={queueStats.daily}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis dataKey="date" fontSize={11} tick={{ fill: "#64748b" }} />
                                    <YAxis fontSize={12} tick={{ fill: "#64748b" }} />
                                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0" }} />
                                    <Line type="monotone" dataKey="patients" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 3 }} />
                                </LineChart>
                            </ResponsiveContainer>
                        ) : <div className="flex items-center justify-center h-[260px] text-slate-400">No data yet</div>}
                    </CardContent>
                </Card>
            </div>

            {/* ─── ROW: Inventory Health ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5 text-red-600" />Low Stock Alerts
                        </CardTitle>
                        <CardDescription>Items with &lt;20 units</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {inventoryHealth?.low_stock?.length > 0 ? (
                            <div className="space-y-2 max-h-[260px] overflow-y-auto">
                                {inventoryHealth.low_stock.map((item: any, i: number) => (
                                    <div key={i} className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-100">
                                        <span className="font-medium text-sm text-slate-800">{item.name}</span>
                                        <Badge className={`${item.quantity <= 5 ? "bg-red-500" : "bg-amber-500"} text-white`}>{item.quantity} left</Badge>
                                    </div>
                                ))}
                            </div>
                        ) : <div className="flex items-center justify-center h-[260px] text-emerald-500 font-medium">✅ All items well stocked</div>}
                    </CardContent>
                </Card>

                <Card className="shadow-sm border-slate-200">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Package className="h-5 w-5 text-orange-600" />Expiring Soon
                        </CardTitle>
                        <CardDescription>Within 30 days</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {inventoryHealth?.expiring_soon?.length > 0 ? (
                            <div className="space-y-2 max-h-[260px] overflow-y-auto">
                                {inventoryHealth.expiring_soon.map((item: any, i: number) => (
                                    <div key={i} className="flex items-center justify-between p-3 bg-amber-50 rounded-lg border border-amber-100">
                                        <span className="font-medium text-sm text-slate-800">{item.name}</span>
                                        <div className="text-right">
                                            <Badge className={`${item.days_left <= 7 ? "bg-red-500" : "bg-amber-500"} text-white`}>{item.days_left} days</Badge>
                                            <p className="text-xs text-slate-500 mt-0.5">{item.expiry}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : <div className="flex items-center justify-center h-[260px] text-emerald-500 font-medium">✅ No items expiring soon</div>}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
