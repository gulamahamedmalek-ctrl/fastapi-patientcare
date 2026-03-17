import { useState } from "react";
import { toast } from "sonner";
import { Loader2, KeyRound } from "lucide-react";
import { api } from "@/services/api";

import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface UserProfileDialogProps {
    children: React.ReactNode;
}

export function UserProfileDialog({ children }: UserProfileDialogProps) {
    const [open, setOpen] = useState(false);

    // Change password state
    const [oldPassword, setOldPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [isChangingPassword, setIsChangingPassword] = useState(false);

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();

        if (newPassword !== confirmPassword) {
            toast.error("Passwords do not match");
            return;
        }

        if (newPassword.length < 6) {
            toast.error("New password must be at least 6 characters");
            return;
        }

        setIsChangingPassword(true);
        try {
            const response = await api.post("/api/auth/change-password", {
                old_password: oldPassword,
                new_password: newPassword,
            });

            toast.success("Success", { description: response.data.message });
            setOldPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setOpen(false); // Close dialog on success

        } catch (error: any) {
            toast.error("Failed", {
                description: error.response?.data?.detail || "Could not change password."
            });
        } finally {
            setIsChangingPassword(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {children}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Account Settings</DialogTitle>
                    <DialogDescription>
                        Update your credentials here. Click save when you're done.
                    </DialogDescription>
                </DialogHeader>

                <div className="mt-4 border-t pt-4">
                    <h4 className="text-sm font-semibold mb-4 flex items-center text-slate-700">
                        <KeyRound className="w-4 h-4 mr-2" /> Change Password
                    </h4>
                    <form onSubmit={handleChangePassword} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="old_pwd">Current Password</Label>
                            <Input
                                id="old_pwd"
                                type="password"
                                required
                                value={oldPassword}
                                onChange={(e) => setOldPassword(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="new_pwd">New Password</Label>
                            <Input
                                id="new_pwd"
                                type="password"
                                required
                                minLength={6}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="conf_pwd">Confirm New Password</Label>
                            <Input
                                id="conf_pwd"
                                type="password"
                                required
                                minLength={6}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                            />
                        </div>
                        <Button type="submit" className="w-full" disabled={isChangingPassword}>
                            {isChangingPassword ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                            Update Password
                        </Button>
                    </form>
                </div>
            </DialogContent>
        </Dialog>
    );
}
