"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/services/api";
import { Card, CardContent } from "@/components/ui/card";
import { Users, Stethoscope, Calculator, Package, ArrowRight, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface DashboardStats {
    total_patients: number;
    active_queue: number;
    pending_orders: number;
    low_stock: number;
}

export default function DashboardOverview() {
    const { user } = useAuth();
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get("/api/dashboard/stats")
            .then((res) => setStats(res.data))
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const statCards = [
        { name: "Total Patients", value: stats?.total_patients ?? "—", icon: Users, color: "text-blue-600", bg: "bg-blue-100", href: "/patients" },
        { name: "Active Queue", value: stats?.active_queue ?? "—", icon: Stethoscope, color: "text-emerald-600", bg: "bg-emerald-100", href: "/queue" },
        { name: "Pending Rx Orders", value: stats?.pending_orders ?? "—", icon: Package, color: "text-amber-600", bg: "bg-amber-100", href: "/pharmacy-orders" },
        { name: "Low Stock Alerts", value: stats?.low_stock ?? "—", icon: Calculator, color: "text-rose-600", bg: "bg-rose-100", href: "/inventory" },
    ];

    return (
        <div className="max-w-6xl mx-auto space-y-8">
            <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100"
            >
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">
                        Welcome back, {user?.role === 'doctor' ? 'Dr. ' : ''}{user?.name?.split(' ')[0]}
                    </h2>
                    <p className="text-slate-500 mt-1">Here is what's happening at your hospital today.</p>
                </div>
                <div className="flex gap-3">
                    {(user?.role === 'admin' || user?.role === 'receptionist' || user?.role === 'doctor') && (
                        <Button asChild variant="outline" className="bg-white">
                            <Link href="/patients/new">Add Patient</Link>
                        </Button>
                    )}
                    <Button asChild className="shadow-md shadow-blue-500/20">
                        <Link href="/queue">View Live Queue</Link>
                    </Button>
                </div>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {statCards.map((stat, i) => (
                    <motion.div
                        key={stat.name}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.08 }}
                    >
                        <Link href={stat.href}>
                            <Card className="border-slate-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer group">
                                <CardContent className="p-6 flex items-center gap-4">
                                    <div className={`p-4 rounded-xl ${stat.bg}`}>
                                        <stat.icon className={`h-6 w-6 ${stat.color}`} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-slate-500">{stat.name}</p>
                                        {loading ? (
                                            <Loader2 className="h-5 w-5 animate-spin text-slate-300 mt-1" />
                                        ) : (
                                            <h3 className="text-2xl font-bold text-slate-800">{stat.value}</h3>
                                        )}
                                    </div>
                                    <ArrowRight className="h-4 w-4 text-slate-300 ml-auto group-hover:text-slate-500 transition-colors" />
                                </CardContent>
                            </Card>
                        </Link>
                    </motion.div>
                ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="col-span-1 shadow-sm border-slate-100">
                    <CardContent className="p-6 space-y-4">
                        <div>
                            <h3 className="text-lg font-semibold text-slate-800">Quick Actions</h3>
                            <p className="text-sm text-slate-500 mt-1">Common tasks for your role.</p>
                        </div>
                        {user?.role === 'admin' && (
                            <Link href="/users" className="p-4 border border-slate-100 rounded-xl hover:border-blue-200 transition-colors flex justify-between items-center group cursor-pointer bg-slate-50/50 block">
                                <div>
                                    <h4 className="font-semibold text-slate-800">User Management</h4>
                                    <p className="text-sm text-slate-500">Approve registrations, manage staff</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                            </Link>
                        )}
                        {user?.role === 'doctor' && (
                            <Link href="/queue" className="p-4 border border-slate-100 rounded-xl hover:border-blue-200 transition-colors flex justify-between items-center group cursor-pointer bg-slate-50/50 block">
                                <div>
                                    <h4 className="font-semibold text-slate-800">Queue & Consultations</h4>
                                    <p className="text-sm text-slate-500">Check waiting patients, start consultations</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                            </Link>
                        )}
                        {(user?.role === 'doctor' || user?.role === 'nurse') && (
                            <Link href="/ai-tools" className="p-4 border border-slate-100 rounded-xl hover:border-purple-200 transition-colors flex justify-between items-center group cursor-pointer bg-slate-50/50 block">
                                <div>
                                    <h4 className="font-semibold text-slate-800">AI Assistants</h4>
                                    <p className="text-sm text-slate-500">Symptom checker, drug interaction analysis</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-purple-500 transition-colors" />
                            </Link>
                        )}
                        {user?.role === 'pharmacist' && (
                            <Link href="/pharmacy-orders" className="p-4 border border-slate-100 rounded-xl hover:border-amber-200 transition-colors flex justify-between items-center group cursor-pointer bg-slate-50/50 block">
                                <div>
                                    <h4 className="font-semibold text-slate-800">Pending Prescriptions</h4>
                                    <p className="text-sm text-slate-500">Fulfill and manage pharmacy orders</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-amber-500 transition-colors" />
                            </Link>
                        )}
                        {user?.role === 'receptionist' && (
                            <Link href="/queue" className="p-4 border border-slate-100 rounded-xl hover:border-emerald-200 transition-colors flex justify-between items-center group cursor-pointer bg-slate-50/50 block">
                                <div>
                                    <h4 className="font-semibold text-slate-800">Patient Queue</h4>
                                    <p className="text-sm text-slate-500">Add patients to queue, manage appointments</p>
                                </div>
                                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-500 transition-colors" />
                            </Link>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
