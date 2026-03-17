"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Hospital, Loader2, Mail, KeyRound, ArrowRight, ArrowLeft } from "lucide-react";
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

export default function LoginPage() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");

    // Login Method can be 'password', 'otp', or 'forgot_password'
    const [loginMethod, setLoginMethod] = useState<"password" | "otp" | "forgot_password">("password");
    const [otpStep, setOtpStep] = useState<"request" | "verify">("request");

    const [isLoading, setIsLoading] = useState(false);
    const router = useRouter();
    const { login } = useAuth();

    const handlePasswordLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            const formData = new FormData();
            formData.append("username", email);
            formData.append("password", password);

            const response = await api.post("/login", formData);
            const { access_token, user } = response.data;

            login(access_token, user);
            toast.success("Welcome back!", {
                description: `Logged in safely as ${user.role}.`
            });
            router.push("/dashboard");
        } catch (error: any) {
            toast.error("Login Failed", {
                description: error.response?.data?.detail || "Invalid credentials."
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleSendOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            const response = await api.post("/api/auth/send-otp", { email });
            toast.success("OTP Sent!", { description: response.data.message });
            setOtpStep("verify");
        } catch (error: any) {
            toast.error("Failed to send", {
                description: error.response?.data?.detail || "Error generating OTP."
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            const response = await api.post("/api/auth/verify-otp", { email, otp });
            const { access_token, user } = response.data;

            login(access_token, user);
            toast.success("Welcome back!", {
                description: `Logged in safely via OTP as ${user.role}.`
            });
            router.push("/dashboard");
        } catch (error: any) {
            toast.error("Verification Failed", {
                description: error.response?.data?.detail || "Invalid OTP."
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword.length < 6) {
            toast.error("Password too short", { description: "Must be at least 6 characters" });
            return;
        }
        setIsLoading(true);
        try {
            const response = await api.post("/api/auth/reset-password", { email, otp, new_password: newPassword });
            toast.success("Success", { description: response.data.message });
            setLoginMethod("password");
            setPassword("");
            setOtpStep("request");
        } catch (error: any) {
            toast.error("Reset Failed", {
                description: error.response?.data?.detail || "Invalid OTP or request."
            });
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
                    Advanced Hospital Management System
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
                        {loginMethod === "forgot_password" && (
                            <button
                                onClick={() => setLoginMethod("password")}
                                className="absolute left-6 top-6 text-slate-400 hover:text-slate-600 transition-colors"
                            >
                                <ArrowLeft className="h-5 w-5" />
                            </button>
                        )}
                        <CardTitle className="text-2xl text-center">
                            {loginMethod === "forgot_password" ? "Reset Password" : "Sign in"}
                        </CardTitle>
                        <CardDescription className="text-center">
                            {loginMethod === "forgot_password"
                                ? "Follow the steps to securely reset your password"
                                : "Select your preferred authentication method"}
                        </CardDescription>

                        {loginMethod !== "forgot_password" && (
                            <div className="flex bg-slate-100 p-1 rounded-lg mt-4 w-full mx-auto">
                                <button
                                    onClick={() => setLoginMethod('password')}
                                    className={`flex-1 text-sm py-2 rounded-md font-medium transition-all ${loginMethod === 'password' ? 'bg-white shadow-sm text-blue-700' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    Password
                                </button>
                                <button
                                    onClick={() => { setLoginMethod('otp'); setOtpStep('request'); }}
                                    className={`flex-1 text-sm py-2 rounded-md font-medium transition-all ${loginMethod === 'otp' ? 'bg-white shadow-sm text-blue-700' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    OTP / Email
                                </button>
                            </div>
                        )}
                    </CardHeader>
                    <CardContent className="relative z-10">
                        <AnimatePresence mode="wait">
                            {loginMethod === "password" ? (
                                <motion.form
                                    key="password-form"
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 10 }}
                                    transition={{ duration: 0.2 }}
                                    onSubmit={handlePasswordLogin}
                                    className="space-y-6"
                                >
                                    <div className="space-y-2">
                                        <Label htmlFor="email">Email address</Label>
                                        <div className="mt-1 relative">
                                            <Mail className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                            <Input
                                                id="email"
                                                type="email"
                                                required
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="h-11 pl-10"
                                                placeholder="doctor@hospital.com"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <div className="flex justify-between items-center">
                                            <Label htmlFor="password">Password</Label>
                                            <button
                                                type="button"
                                                onClick={() => { setLoginMethod("forgot_password"); setOtpStep("request"); }}
                                                className="text-xs text-blue-600 hover:text-blue-500 font-medium"
                                            >
                                                Forgot password?
                                            </button>
                                        </div>
                                        <div className="mt-1 relative">
                                            <KeyRound className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                            <Input
                                                id="password"
                                                type="password"
                                                required
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                className="h-11 pl-10"
                                            />
                                        </div>
                                    </div>

                                    <Button disabled={isLoading} className="w-full h-11 text-base shadow-md" type="submit">
                                        {isLoading ? (
                                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Authenticating...</>
                                        ) : "Sign in securely"}
                                    </Button>
                                </motion.form>
                            ) : loginMethod === "otp" ? (
                                <motion.form
                                    key="otp-form"
                                    initial={{ opacity: 0, x: 10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -10 }}
                                    transition={{ duration: 0.2 }}
                                    onSubmit={otpStep === "request" ? handleSendOtp : handleVerifyOtp}
                                    className="space-y-6"
                                >
                                    <div className="space-y-2">
                                        <Label htmlFor="otp-email">Email address</Label>
                                        <div className="mt-1 relative">
                                            <Mail className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                            <Input
                                                id="otp-email"
                                                type="email"
                                                required
                                                disabled={otpStep === "verify"}
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="h-11 pl-10"
                                                placeholder="doctor@hospital.com"
                                            />
                                        </div>
                                    </div>

                                    {otpStep === "verify" && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            className="space-y-2"
                                        >
                                            <div className="flex justify-between items-center">
                                                <Label htmlFor="otp">One-Time Password</Label>
                                                <button type="button" onClick={() => setOtpStep("request")} className="text-xs text-blue-600 hover:text-blue-500 font-medium">
                                                    Resend Code
                                                </button>
                                            </div>
                                            <div className="mt-1 relative">
                                                <KeyRound className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                                <Input
                                                    id="otp"
                                                    type="text"
                                                    required
                                                    maxLength={6}
                                                    value={otp}
                                                    onChange={(e) => setOtp(e.target.value)}
                                                    className="h-11 pl-10 tracking-widest font-mono text-center text-lg"
                                                    placeholder="123456"
                                                />
                                            </div>
                                        </motion.div>
                                    )}

                                    <Button disabled={isLoading || !email} className="w-full h-11 text-base shadow-md" type="submit">
                                        {isLoading ? (
                                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</>
                                        ) : otpStep === "request" ? (
                                            <>Send Authentication Code <ArrowRight className="ml-2 h-4 w-4" /></>
                                        ) : (
                                            "Verify Code & Log In"
                                        )}
                                    </Button>
                                </motion.form>
                            ) : (
                                <motion.form
                                    key="forgot-password-form"
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    transition={{ duration: 0.2 }}
                                    onSubmit={otpStep === "request" ? handleSendOtp : handleResetPassword}
                                    className="space-y-6"
                                >
                                    <div className="space-y-2">
                                        <Label htmlFor="reset-email">Verify Email</Label>
                                        <div className="mt-1 relative">
                                            <Mail className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                                            <Input
                                                id="reset-email"
                                                type="email"
                                                required
                                                disabled={otpStep === "verify"}
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="h-11 pl-10"
                                                placeholder="Account email address"
                                            />
                                        </div>
                                    </div>

                                    {otpStep === "verify" && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            className="space-y-4"
                                        >
                                            <div className="space-y-2">
                                                <div className="flex justify-between items-center">
                                                    <Label htmlFor="reset-otp">Verification Code</Label>
                                                    <button type="button" onClick={() => setOtpStep("request")} className="text-xs text-blue-600 hover:text-blue-500 font-medium">
                                                        Resend Code
                                                    </button>
                                                </div>
                                                <Input
                                                    id="reset-otp"
                                                    type="text"
                                                    required
                                                    maxLength={6}
                                                    value={otp}
                                                    onChange={(e) => setOtp(e.target.value)}
                                                    className="h-11 tracking-widest font-mono text-center text-lg"
                                                    placeholder="123456"
                                                />
                                            </div>

                                            <div className="space-y-2">
                                                <Label htmlFor="new-password">New Password</Label>
                                                <Input
                                                    id="new-password"
                                                    type="password"
                                                    required
                                                    minLength={6}
                                                    value={newPassword}
                                                    onChange={(e) => setNewPassword(e.target.value)}
                                                    className="h-11"
                                                    placeholder="Minimum 6 characters"
                                                />
                                            </div>
                                        </motion.div>
                                    )}

                                    <Button disabled={isLoading || !email} className="w-full h-11 text-base shadow-md" type="submit">
                                        {isLoading ? (
                                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</>
                                        ) : otpStep === "request" ? (
                                            <>Send Reset Code <ArrowRight className="ml-2 h-4 w-4" /></>
                                        ) : (
                                            "Reset Password"
                                        )}
                                    </Button>
                                </motion.form>
                            )}
                        </AnimatePresence>

                        <div className="mt-6 text-center">
                            <p className="text-sm text-slate-400">
                                Don&apos;t have an account?{" "}
                                <Link href="/register" className="text-blue-400 hover:text-blue-300 font-medium transition-colors">
                                    Register
                                </Link>
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    );
}
