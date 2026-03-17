"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Hospital, Loader2, Mail, KeyRound, User, Phone, ArrowRight, ArrowLeft, CheckCircle2 } from "lucide-react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
    const [step, setStep] = useState<"details" | "verify" | "success">("details");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [mobile, setMobile] = useState("");
    const [role, setRole] = useState("doctor");
    const [speciality, setSpeciality] = useState("");
    const [otp, setOtp] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const router = useRouter();
    const { login } = useAuth();

    // Step 1: Send OTP
    const handleSendOTP = async (e: React.FormEvent) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            toast.error("Passwords do not match");
            return;
        }
        if (password.length < 6) {
            toast.error("Password must be at least 6 characters");
            return;
        }

        setIsLoading(true);
        try {
            const response = await api.post("/api/auth/register/send-otp", {
                name,
                email,
                password,
                mobile: mobile || "",
                role,
                speciality: role === "doctor" ? (speciality || null) : null,
            });
            toast.success("Verification code sent!", {
                description: response.data.message,
            });
            setStep("verify");
        } catch (error: any) {
            const detail = error.response?.data?.detail;
            toast.error(Array.isArray(detail) ? (detail[0]?.msg || "Failed") : (detail || "Registration failed"));
        } finally {
            setIsLoading(false);
        }
    };

    // Step 2: Verify OTP and create account
    const handleVerifyOTP = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            const response = await api.post("/api/auth/register/verify", {
                email,
                otp,
            });
            // Account created but pending approval — show success message
            toast.success("Email verified!", {
                description: "Your account is now pending admin approval.",
            });
            setStep("success");
        } catch (error: any) {
            toast.error(error.response?.data?.detail || "Invalid verification code");
        } finally {
            setIsLoading(false);
        }
    };

    // Resend OTP
    const handleResend = async () => {
        setIsLoading(true);
        try {
            await api.post("/api/auth/register/send-otp", {
                name, email, password, mobile: mobile || "", role,
                speciality: role === "doctor" ? (speciality || null) : null,
            });
            toast.success("New code sent!");
        } catch (error: any) {
            toast.error(error.response?.data?.detail || "Failed to resend");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="sm:mx-auto sm:w-full sm:max-w-md flex flex-col items-center"
            >
                <div className="h-16 w-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg mb-4">
                    <Hospital className="h-8 w-8 text-white" />
                </div>
                <h2 className="mt-2 text-center text-3xl font-extrabold text-slate-900 tracking-tight">
                    MedCore
                </h2>
                <p className="mt-2 text-center text-sm text-slate-600">
                    Create your staff account
                </p>
            </motion.div>

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 }}
                className="mt-8 sm:mx-auto sm:w-full sm:max-w-md"
            >
                <Card className="shadow-xl border-slate-200/60 backdrop-blur-sm relative overflow-hidden">
                    <CardHeader className="space-y-1 pb-6 relative z-10">
                        {step === "verify" && (
                            <button
                                onClick={() => setStep("details")}
                                className="absolute left-6 top-6 text-slate-400 hover:text-slate-600 transition-colors"
                            >
                                <ArrowLeft className="h-5 w-5" />
                            </button>
                        )}
                        <CardTitle className="text-2xl text-center">
                            {step === "details" ? "Register" : "Verify Email"}
                        </CardTitle>
                        <CardDescription className="text-center">
                            {step === "details"
                                ? "Fill in your details to create an account"
                                : `Enter the 6-digit code sent to ${email}`}
                        </CardDescription>

                        {/* Step indicator */}
                        {step !== "success" && (
                            <div className="flex items-center justify-center gap-3 pt-3">
                                <div className={`flex items-center gap-1.5 text-xs font-medium ${step === "details" ? "text-blue-600" : "text-green-600"}`}>
                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs ${step === "details" ? "bg-blue-600" : "bg-green-600"}`}>
                                        {step === "details" ? "1" : <CheckCircle2 className="h-3.5 w-3.5" />}
                                    </div>
                                    Details
                                </div>
                                <div className="w-8 h-px bg-slate-300" />
                                <div className={`flex items-center gap-1.5 text-xs font-medium ${step === "verify" ? "text-blue-600" : "text-slate-400"}`}>
                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${step === "verify" ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-500"}`}>
                                        2
                                    </div>
                                    Verify
                                </div>
                            </div>
                        )}
                    </CardHeader>
                    <CardContent className="relative z-10">
                        <AnimatePresence mode="wait">
                            {step === "details" ? (
                                <motion.form
                                    key="details-form"
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 10 }}
                                    transition={{ duration: 0.2 }}
                                    onSubmit={handleSendOTP}
                                    className="space-y-4"
                                >
                                    <div className="space-y-2">
                                        <Label htmlFor="name">Full Name</Label>
                                        <div className="relative">
                                            <User className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                            <Input
                                                id="name"
                                                type="text"
                                                placeholder="Dr. Sarah Smith"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                required
                                                className="h-11 pl-10"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="email">Email</Label>
                                        <div className="relative">
                                            <Mail className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                            <Input
                                                id="email"
                                                type="email"
                                                placeholder="you@gmail.com"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                required
                                                className="h-11 pl-10"
                                            />
                                        </div>
                                        <p className="text-xs text-slate-500">A verification code will be sent to this email</p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="mobile">Mobile (Optional)</Label>
                                        <div className="relative">
                                            <Phone className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                            <Input
                                                id="mobile"
                                                type="tel"
                                                placeholder="9876543210"
                                                value={mobile}
                                                onChange={(e) => setMobile(e.target.value)}
                                                className="h-11 pl-10"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="role">Role</Label>
                                        <select
                                            id="role"
                                            value={role}
                                            onChange={(e) => setRole(e.target.value)}
                                            className="w-full h-11 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="doctor">Doctor</option>
                                            <option value="receptionist">Receptionist</option>
                                            <option value="nurse">Nurse</option>
                                            <option value="pharmacist">Pharmacist</option>
                                            <option value="lab_technician">Lab Technician</option>
                                        </select>
                                    </div>

                                    {role === "doctor" && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: "auto" }}
                                            className="space-y-2"
                                        >
                                            <Label htmlFor="speciality">Speciality</Label>
                                            <Input
                                                id="speciality"
                                                type="text"
                                                placeholder="E.g. Cardiology, General Medicine"
                                                value={speciality}
                                                onChange={(e) => setSpeciality(e.target.value)}
                                                className="h-11"
                                            />
                                        </motion.div>
                                    )}

                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-2">
                                            <Label htmlFor="password">Password</Label>
                                            <div className="relative">
                                                <KeyRound className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                                <Input
                                                    id="password"
                                                    type="password"
                                                    placeholder="••••••"
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    required
                                                    className="h-11 pl-10"
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="confirmPassword">Confirm</Label>
                                            <div className="relative">
                                                <KeyRound className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                                <Input
                                                    id="confirmPassword"
                                                    type="password"
                                                    placeholder="••••••"
                                                    value={confirmPassword}
                                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                                    required
                                                    className="h-11 pl-10"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <Button disabled={isLoading} className="w-full h-11 text-base shadow-md" type="submit">
                                        {isLoading ? (
                                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending Code...</>
                                        ) : (
                                            <>Send Verification Code <ArrowRight className="ml-2 h-4 w-4" /></>
                                        )}
                                    </Button>
                                </motion.form>
                            ) : step === "verify" ? (
                                <motion.form
                                    key="verify-form"
                                    initial={{ opacity: 0, x: 10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -10 }}
                                    transition={{ duration: 0.2 }}
                                    onSubmit={handleVerifyOTP}
                                    className="space-y-6"
                                >
                                    <div className="text-center py-2">
                                        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-blue-50 mb-3">
                                            <Mail className="h-6 w-6 text-blue-600" />
                                        </div>
                                        <p className="text-sm text-slate-600">
                                            We sent a 6-digit verification code to
                                        </p>
                                        <p className="font-semibold text-slate-900 mt-1">{email}</p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="otp">Verification Code</Label>
                                        <div className="relative">
                                            <KeyRound className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                            <Input
                                                id="otp"
                                                type="text"
                                                required
                                                maxLength={6}
                                                value={otp}
                                                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                                                className="h-12 pl-10 tracking-[0.3em] font-mono text-center text-xl"
                                                placeholder="000000"
                                                autoFocus
                                            />
                                        </div>
                                        <p className="text-xs text-slate-500 text-center">
                                            Code expires in 5 minutes
                                        </p>
                                    </div>

                                    <Button disabled={isLoading || otp.length < 6} className="w-full h-11 text-base shadow-md" type="submit">
                                        {isLoading ? (
                                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying...</>
                                        ) : (
                                            "Verify & Create Account"
                                        )}
                                    </Button>

                                    <div className="text-center">
                                        <button
                                            type="button"
                                            onClick={handleResend}
                                            disabled={isLoading}
                                            className="text-sm text-blue-600 hover:text-blue-500 font-medium transition-colors"
                                        >
                                            Didn&apos;t receive the code? Resend
                                        </button>
                                    </div>
                                </motion.form>
                            ) : step === "success" ? (
                                <motion.div
                                    key="success-screen"
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="text-center py-6 space-y-4"
                                >
                                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mb-2">
                                        <CheckCircle2 className="h-8 w-8 text-green-600" />
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-900">Registration Complete!</h3>
                                    <p className="text-slate-600 text-sm max-w-sm mx-auto">
                                        Your email has been verified. Your account is now
                                        <span className="font-semibold text-amber-600"> pending admin approval</span>.
                                    </p>
                                    <p className="text-slate-500 text-xs">
                                        You will be able to log in once the hospital administrator approves your registration.
                                    </p>
                                    <Button asChild className="w-full h-11 mt-4">
                                        <Link href="/login">Go to Login Page</Link>
                                    </Button>
                                </motion.div>
                            ) : null}
                        </AnimatePresence>

                        <div className="mt-6 text-center">
                            <p className="text-sm text-slate-500">
                                Already have an account?{" "}
                                <Link
                                    href="/login"
                                    className="text-blue-600 hover:text-blue-500 font-medium transition-colors"
                                >
                                    Sign in
                                </Link>
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    );
}
