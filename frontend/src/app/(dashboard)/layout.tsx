"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, Hospital, Users, LayoutDashboard, Stethoscope, Package, LogOut, FileText, Settings, Bot, UserCog, Menu, X, Receipt, FlaskConical, BarChart3 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserProfileDialog } from "@/components/profile/UserProfileDialog";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { user, isLoading, logout } = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const [isMounted, setIsMounted] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    useEffect(() => {
        if (!isLoading && !user && isMounted) {
            router.push("/login");
        }
    }, [user, isLoading, router, isMounted]);

    useEffect(() => {
        setIsSidebarOpen(false);
    }, [pathname]);

    if (isLoading || !isMounted) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user) return null;

    const navigation = [
        { name: 'Overview', href: '/dashboard', icon: LayoutDashboard, allowedRoles: ['admin', 'doctor', 'receptionist', 'nurse', 'pharmacist', 'lab_technician'] },
        { name: 'Patients', href: '/patients', icon: Users, allowedRoles: ['admin', 'doctor', 'receptionist', 'nurse'] },
        { name: 'Queue', href: '/queue', icon: Stethoscope, allowedRoles: ['doctor', 'receptionist', 'nurse'] },
        { name: 'Appointments', href: '/appointments', icon: FileText, allowedRoles: ['doctor', 'receptionist'] },
        { name: 'Lab Requests', href: '/lab-requests', icon: FlaskConical, allowedRoles: ['doctor', 'nurse', 'lab_technician'] },
        { name: 'Pharmacy Orders', href: '/pharmacy-orders', icon: Package, allowedRoles: ['pharmacist'] },
        { name: 'Pharmacy Tools', href: '/inventory', icon: Package, allowedRoles: ['pharmacist'] },
        { name: 'Billing', href: '/billing', icon: Receipt, allowedRoles: ['receptionist'] },
        { name: 'AI Assistants', href: '/ai-tools', icon: Bot, allowedRoles: ['admin', 'doctor', 'receptionist', 'nurse', 'pharmacist', 'lab_technician'] },
        { name: 'Analytics', href: '/analytics', icon: BarChart3, allowedRoles: ['admin', 'doctor'] },
        { name: 'User Management', href: '/users', icon: UserCog, allowedRoles: ['admin'] },
        { name: 'Audit Logs', href: '/audit', icon: FileText, allowedRoles: ['admin'] },
    ];

    const filteredNavigation = navigation.filter(item => item.allowedRoles.includes(user.role));

    return (
        <div className="min-h-screen bg-slate-50 flex">
            {/* Mobile Sidebar Overlay */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/50 z-20 md:hidden"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <div className={`w-64 bg-slate-900 text-white flex flex-col fixed h-full z-30 transition-transform duration-300 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>
                <div className="h-16 flex items-center justify-between px-6 bg-slate-950 border-b border-slate-800">
                    <div className="flex items-center">
                        <Hospital className="h-6 w-6 text-blue-400 mr-3" />
                        <span className="text-xl font-bold tracking-tight">MedCore</span>
                    </div>
                    <button
                        className="md:hidden text-slate-400 hover:text-white"
                        onClick={() => setIsSidebarOpen(false)}
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto py-6 px-4 space-y-1">
                    {filteredNavigation.map((item) => {
                        const isActive = pathname.startsWith(item.href);
                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-colors ${isActive
                                    ? 'bg-blue-600/10 text-blue-400'
                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                                    }`}
                            >
                                <item.icon className={`mr-3 h-5 w-5 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                                {item.name}
                            </Link>
                        )
                    })}
                </div>

                <div className="p-4 border-t border-slate-800">
                    <UserProfileDialog>
                        <button className="flex flex-row items-center mb-4 px-2 w-full text-left hover:bg-slate-800 rounded-lg py-2 transition-colors cursor-pointer outline-none">
                            <div className="h-8 w-8 rounded-full bg-slate-700 flex items-center justify-center text-sm font-bold uppercase overflow-hidden shrink-0">
                                {user.image_path ? (
                                    <img src={`http://127.0.0.1:8000/${user.image_path}`} alt="Avatar" className="h-full w-full object-cover" />
                                ) : (
                                    user.name.charAt(0)
                                )}
                            </div>
                            <div className="ml-3 flex-1 min-w-0">
                                <p className="text-sm font-medium text-white truncate">{user.name}</p>
                                <p className="text-xs text-slate-400 capitalize">{user.role}</p>
                            </div>
                        </button>
                    </UserProfileDialog>
                    <button
                        onClick={logout}
                        className="w-full flex items-center px-4 py-2 text-sm font-medium text-red-400 hover:bg-slate-800 hover:text-red-300 rounded-lg transition-colors"
                    >
                        <LogOut className="mr-3 h-4 w-4" />
                        Sign Out
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 md:ml-64 flex flex-col min-h-screen w-full transition-all duration-300">
                <header className="h-16 bg-white border-b border-slate-200 flex items-center px-4 sm:px-8 shadow-sm justify-between sticky top-0 z-10">
                    <div className="flex items-center">
                        <button
                            className="mr-4 md:hidden text-slate-600 hover:text-slate-900"
                            onClick={() => setIsSidebarOpen(true)}
                        >
                            <Menu className="h-6 w-6" />
                        </button>
                        <h1 className="text-xl font-semibold text-slate-800 capitalize">
                            {pathname.split('/')[1] || 'Dashboard'}
                        </h1>
                    </div>
                </header>
                <main className="flex-1 p-8 overflow-y-auto">
                    {children}
                </main>
            </div>
        </div>
    );
}
