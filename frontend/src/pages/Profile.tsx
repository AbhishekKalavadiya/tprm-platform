/**
 * =============================================================================
 * Profile Page - User Profile Management
 * =============================================================================
 *
 * A premium profile page that shows the logged-in user's details, activity stats,
 * and provides self-service editing for name, email, and password.
 * Content adapts based on the user's role.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import PageHeader from '../components/PageHeader';
import { Container } from '../components/ui/layout';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Separator } from '../components/ui/separator';
import { Badge } from '../components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar';
import {
    User,
    Mail,
    Shield,
    Clock,
    Building2,
    ChevronRight,
    Save,
    Lock,
    Eye,
    EyeOff,
    Briefcase,
    ClipboardCheck,
    Loader2,
    AlertTriangle,
    CheckCircle2,
    Activity,
    Calendar,
    FileText,
    TrendingUp,
    Pencil,
    X,
} from 'lucide-react';

// ─── Role Configuration ──────────────────────────────────────────────────────
const ROLE_CONFIG: Record<string, { color: string; bgColor: string; borderColor: string; icon: string; description: string }> = {
    'Administrator': {
        color: 'text-purple-700 dark:text-purple-300',
        bgColor: 'bg-purple-50 dark:bg-purple-950/40',
        borderColor: 'border-purple-200 dark:border-purple-800',
        icon: '👑',
        description: 'Full system access — manage users, vendors, settings, and all platform features.'
    },
    'Risk Manager': {
        color: 'text-blue-700 dark:text-blue-300',
        bgColor: 'bg-blue-50 dark:bg-blue-950/40',
        borderColor: 'border-blue-200 dark:border-blue-800',
        icon: '🛡️',
        description: 'Manage vendors, assessments, questionnaires, risk workflows, and user access.'
    },
    'Reviewer': {
        color: 'text-amber-700 dark:text-amber-300',
        bgColor: 'bg-amber-50 dark:bg-amber-950/40',
        borderColor: 'border-amber-200 dark:border-amber-800',
        icon: '🔍',
        description: 'Review assessments, vendors, and risk data with read-only access.'
    },
    'Assessor': {
        color: 'text-teal-700 dark:text-teal-300',
        bgColor: 'bg-teal-50 dark:bg-teal-950/40',
        borderColor: 'border-teal-200 dark:border-teal-800',
        icon: '📝',
        description: 'Conduct assessments and manage vendor risk evaluations.'
    },
    'Business Owner': {
        color: 'text-indigo-700 dark:text-indigo-300',
        bgColor: 'bg-indigo-50 dark:bg-indigo-950/40',
        borderColor: 'border-indigo-200 dark:border-indigo-800',
        icon: '💼',
        description: 'Manage owned vendors, view assessments, and monitor live vendor dashboards.'
    },
    'Collaborator': {
        color: 'text-green-700 dark:text-green-300',
        bgColor: 'bg-green-50 dark:bg-green-950/40',
        borderColor: 'border-green-200 dark:border-green-800',
        icon: '🤝',
        description: 'View dashboard and collaborate on assigned assessments.'
    },
    'Vendor': {
        color: 'text-orange-700 dark:text-orange-300',
        bgColor: 'bg-orange-50 dark:bg-orange-950/40',
        borderColor: 'border-orange-200 dark:border-orange-800',
        icon: '🏢',
        description: 'Complete questionnaires and respond to assessment findings.'
    },
    'Auditor': {
        color: 'text-slate-700 dark:text-slate-300',
        bgColor: 'bg-slate-50 dark:bg-slate-950/40',
        borderColor: 'border-slate-200 dark:border-slate-800',
        icon: '📋',
        description: 'Read-only access to vendors, assessments, audit logs, and reports.'
    }
};

// ─── Types ───────────────────────────────────────────────────────────────────
interface ProfileStats {
    vendorsManaged: number;
    assessmentsCompleted: number;
    assessmentsInProgress: number;
    totalAssessments: number;
}

interface TenantInfo {
    name: string;
    slug: string;
    plan: string;
}

const Profile: React.FC = () => {
    const { user } = useAuth();
    const { showToast } = useToast();

    // State
    const [profileData, setProfileData] = useState<any>(null);
    const [stats, setStats] = useState<ProfileStats>({
        vendorsManaged: 0, assessmentsCompleted: 0, assessmentsInProgress: 0, totalAssessments: 0
    });
    const [tenantInfo, setTenantInfo] = useState<TenantInfo | null>(null);
    const [loading, setLoading] = useState(true);

    // Edit states
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [editName, setEditName] = useState('');
    const [editEmail, setEditEmail] = useState('');
    const [savingProfile, setSavingProfile] = useState(false);

    // Password states
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);

    // ─── Load profile data ─────────────────────────────────────────────
    const loadProfile = useCallback(async () => {
        try {
            setLoading(true);
            const response = await api.get('/profile');
            const data = response.data.data;

            setProfileData(data.user);
            setStats(data.stats || { vendorsManaged: 0, assessmentsCompleted: 0, assessmentsInProgress: 0, totalAssessments: 0 });
            setTenantInfo(data.tenant);
            setEditName(data.user.name || '');
            setEditEmail(data.user.email || '');
        } catch (error: any) {
            console.error('Failed to load profile:', error);
            showToast('Failed to load profile data', 'error');
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    // ─── Save profile ──────────────────────────────────────────────────
    const handleSaveProfile = async () => {
        if (!editName.trim()) {
            showToast('Name is required', 'error');
            return;
        }
        if (!editEmail.trim()) {
            showToast('Email is required', 'error');
            return;
        }

        try {
            setSavingProfile(true);
            await api.put('/profile', { name: editName.trim(), email: editEmail.trim() });
            showToast('Profile updated successfully', 'success');
            setIsEditingProfile(false);
            loadProfile();
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to update profile', 'error');
        } finally {
            setSavingProfile(false);
        }
    };

    // ─── Change password ───────────────────────────────────────────────
    const handleChangePassword = async () => {
        if (!currentPassword) {
            showToast('Current password is required', 'error');
            return;
        }
        if (!newPassword || newPassword.length < 6) {
            showToast('New password must be at least 6 characters', 'error');
            return;
        }
        if (newPassword !== confirmPassword) {
            showToast('New passwords do not match', 'error');
            return;
        }

        try {
            setSavingPassword(true);
            await api.put('/profile/password', { currentPassword, newPassword });
            showToast('Password changed successfully', 'success');
            setIsChangingPassword(false);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (error: any) {
            showToast(error.response?.data?.message || 'Failed to change password', 'error');
        } finally {
            setSavingPassword(false);
        }
    };

    // ─── Helpers ────────────────────────────────────────────────────────
    const userRole = profileData?.role || user?.role || 'Collaborator';
    const roleConfig = ROLE_CONFIG[userRole] || ROLE_CONFIG['Collaborator'];
    const initials = (profileData?.name || user?.name || 'U')
        .split(' ')
        .map((s: string) => s.charAt(0))
        .join('')
        .substring(0, 2)
        .toUpperCase();

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return 'Never';
        return new Date(dateStr).toLocaleDateString('en-US', {
            year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    };

    // ─── Loading State ─────────────────────────────────────────────────
    if (loading) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
                    <p className="text-sm text-muted-foreground">Loading profile...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full overflow-hidden flex flex-col">
            {/* Header */}
            <Container className="py-6">
                <PageHeader
                    title="My Profile"
                    subtitle="View and manage your account settings"
                    breadcrumbs={[
                        { label: 'Home', href: '/dashboard' },
                        { label: 'Profile' }
                    ]}
                />
            </Container>

            {/* Content - Scrollable */}
            <div className="flex-1 overflow-y-auto">
                <Container className="pb-10">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                        {/* ────────────────────────────────────────────────
                            LEFT COLUMN - Profile Card & Role Card 
                           ──────────────────────────────────────────────── */}
                        <div className="lg:col-span-1 space-y-6">

                            {/* Profile Card */}
                            <Card className="relative overflow-hidden">
                                {/* Gradient Header Banner */}
                                <div className="h-28 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 relative">
                                    <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSA2MCAwIEwgMCAwIDAgNjAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjA4KSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-30" />
                                </div>

                                {/* Avatar - Overlapping */}
                                <div className="flex justify-center -mt-14 relative z-10">
                                    <Avatar className="h-28 w-28 border-4 border-white dark:border-slate-800 shadow-xl ring-4 ring-white/20">
                                        <AvatarImage
                                            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(profileData?.name || 'User')}&background=6366f1&color=fff&size=128&bold=true`}
                                        />
                                        <AvatarFallback className="bg-indigo-600 text-white text-2xl font-bold">
                                            {initials}
                                        </AvatarFallback>
                                    </Avatar>
                                </div>

                                <CardContent className="pt-4 pb-6 text-center">
                                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                                        {profileData?.name || 'User'}
                                    </h2>
                                    <p className="text-sm text-muted-foreground mt-0.5">
                                        {profileData?.email || ''}
                                    </p>

                                    {/* Role Badge */}
                                    <div className="mt-3 flex justify-center">
                                        <Badge
                                            variant="outline"
                                            className={`${roleConfig.color} ${roleConfig.bgColor} ${roleConfig.borderColor} px-3 py-1 text-xs font-semibold`}
                                        >
                                            <span className="mr-1.5">{roleConfig.icon}</span>
                                            {userRole}
                                        </Badge>
                                    </div>

                                    {profileData?.isSuperAdmin && (
                                        <div className="mt-2 flex justify-center">
                                            <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 px-3 py-1 text-xs font-semibold shadow-sm">
                                                ⭐ Super Admin
                                            </Badge>
                                        </div>
                                    )}

                                    <Separator className="my-4" />

                                    {/* Quick Info */}
                                    <div className="space-y-3 text-left">
                                        {tenantInfo && (
                                            <div className="flex items-center gap-3 text-sm">
                                                <div className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-center flex-shrink-0">
                                                    <Building2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">Organization</p>
                                                    <p className="font-medium text-slate-800 dark:text-slate-200">{tenantInfo.name}</p>
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex items-center gap-3 text-sm">
                                            <div className="h-8 w-8 rounded-lg bg-green-50 dark:bg-green-950/40 flex items-center justify-center flex-shrink-0">
                                                <Activity className="h-4 w-4 text-green-600 dark:text-green-400" />
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground">Account Status</p>
                                                <p className="font-medium text-green-700 dark:text-green-400">
                                                    {profileData?.isActive ? 'Active' : 'Inactive'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3 text-sm">
                                            <div className="h-8 w-8 rounded-lg bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center flex-shrink-0">
                                                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground">Last Login</p>
                                                <p className="font-medium text-slate-800 dark:text-slate-200 text-xs">
                                                    {formatDate(profileData?.lastLogin)}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3 text-sm">
                                            <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                                                <Calendar className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                                            </div>
                                            <div>
                                                <p className="text-xs text-muted-foreground">Member Since</p>
                                                <p className="font-medium text-slate-800 dark:text-slate-200 text-xs">
                                                    {formatDate(profileData?.createdAt)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Role Permissions Card */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                                        <Shield className="h-4 w-4 text-indigo-500" />
                                        Role & Permissions
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className={`rounded-lg p-3 ${roleConfig.bgColor} border ${roleConfig.borderColor}`}>
                                        <p className={`text-xs font-semibold ${roleConfig.color} mb-1`}>
                                            {roleConfig.icon} {userRole}
                                        </p>
                                        <p className="text-xs text-muted-foreground leading-relaxed">
                                            {roleConfig.description}
                                        </p>
                                    </div>

                                    {/* Feature Flags */}
                                    {profileData?.features && profileData.features.length > 0 && (
                                        <div>
                                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                                                Additional Permissions
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {profileData.features.map((f: string) => (
                                                    <Badge
                                                        key={f}
                                                        variant="outline"
                                                        className="text-[10px] bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                                                    >
                                                        {f.replace(/_/g, ' ')}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {tenantInfo?.plan && (
                                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                                            <span className="text-xs text-muted-foreground">Plan</span>
                                            <Badge variant="outline" className="text-xs capitalize">
                                                {tenantInfo.plan}
                                            </Badge>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* ────────────────────────────────────────────────
                            RIGHT COLUMN - Stats, Edit, Password
                           ──────────────────────────────────────────────── */}
                        <div className="lg:col-span-2 space-y-6">

                            {/* Activity Stats */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                {[
                                    {
                                        label: 'Vendors Managed',
                                        value: stats.vendorsManaged,
                                        icon: Briefcase,
                                        color: 'text-indigo-600 dark:text-indigo-400',
                                        bg: 'bg-indigo-50 dark:bg-indigo-950/40',
                                    },
                                    {
                                        label: 'Total Assessments',
                                        value: stats.totalAssessments,
                                        icon: FileText,
                                        color: 'text-blue-600 dark:text-blue-400',
                                        bg: 'bg-blue-50 dark:bg-blue-950/40',
                                    },
                                    {
                                        label: 'Completed',
                                        value: stats.assessmentsCompleted,
                                        icon: CheckCircle2,
                                        color: 'text-emerald-600 dark:text-emerald-400',
                                        bg: 'bg-emerald-50 dark:bg-emerald-950/40',
                                    },
                                    {
                                        label: 'In Progress',
                                        value: stats.assessmentsInProgress,
                                        icon: TrendingUp,
                                        color: 'text-amber-600 dark:text-amber-400',
                                        bg: 'bg-amber-50 dark:bg-amber-950/40',
                                    },
                                ].map((stat) => (
                                    <Card key={stat.label} className="overflow-hidden">
                                        <CardContent className="p-4">
                                            <div className="flex items-start justify-between mb-2">
                                                <div className={`h-9 w-9 rounded-xl ${stat.bg} flex items-center justify-center`}>
                                                    <stat.icon className={`h-4.5 w-4.5 ${stat.color}`} />
                                                </div>
                                            </div>
                                            <p className="text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
                                                {stat.value}
                                            </p>
                                            <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
                                                {stat.label}
                                            </p>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>

                            {/* Edit Profile Card */}
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between pb-4">
                                    <div>
                                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                                            <User className="h-4 w-4 text-indigo-500" />
                                            Profile Information
                                        </CardTitle>
                                        <CardDescription className="mt-1">
                                            Update your personal details
                                        </CardDescription>
                                    </div>
                                    {!isEditingProfile && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                setEditName(profileData?.name || '');
                                                setEditEmail(profileData?.email || '');
                                                setIsEditingProfile(true);
                                            }}
                                            className="gap-1.5"
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                            Edit
                                        </Button>
                                    )}
                                </CardHeader>
                                <CardContent>
                                    {isEditingProfile ? (
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <Label htmlFor="edit-name" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                                        Full Name
                                                    </Label>
                                                    <Input
                                                        id="edit-name"
                                                        value={editName}
                                                        onChange={(e) => setEditName(e.target.value)}
                                                        placeholder="Enter your name"
                                                        className="h-10"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label htmlFor="edit-email" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                                        Email Address
                                                    </Label>
                                                    <Input
                                                        id="edit-email"
                                                        type="email"
                                                        value={editEmail}
                                                        onChange={(e) => setEditEmail(e.target.value)}
                                                        placeholder="Enter your email"
                                                        className="h-10"
                                                    />
                                                </div>
                                            </div>

                                            {/* Non-editable fields */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <Label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                                        Role
                                                    </Label>
                                                    <div className="h-10 flex items-center px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                                                        <span className="text-sm text-slate-500 dark:text-slate-400">{userRole}</span>
                                                        <Lock className="ml-auto h-3.5 w-3.5 text-slate-400" />
                                                    </div>
                                                    <p className="text-[10px] text-muted-foreground">
                                                        Contact your administrator to change your role
                                                    </p>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                                        User ID
                                                    </Label>
                                                    <div className="h-10 flex items-center px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                                                        <span className="text-xs text-slate-400 font-mono truncate">
                                                            {profileData?._id || ''}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Action Buttons */}
                                            <div className="flex items-center gap-3 pt-2">
                                                <Button
                                                    onClick={handleSaveProfile}
                                                    disabled={savingProfile}
                                                    className="gap-1.5 bg-indigo-600 hover:bg-indigo-700"
                                                >
                                                    {savingProfile ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <Save className="h-4 w-4" />
                                                    )}
                                                    Save Changes
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    onClick={() => setIsEditingProfile(false)}
                                                    disabled={savingProfile}
                                                >
                                                    <X className="h-4 w-4 mr-1" />
                                                    Cancel
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                            {[
                                                { icon: User, label: 'Full Name', value: profileData?.name },
                                                { icon: Mail, label: 'Email', value: profileData?.email },
                                                { icon: Shield, label: 'Role', value: userRole },
                                                { icon: Building2, label: 'Organization', value: tenantInfo?.name || 'N/A' },
                                            ].map((item) => (
                                                <div key={item.label} className="flex items-start gap-3">
                                                    <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                                                        <item.icon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-muted-foreground font-medium">{item.label}</p>
                                                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                                                            {item.value || 'N/A'}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Change Password Card */}
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between pb-4">
                                    <div>
                                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                                            <Lock className="h-4 w-4 text-amber-500" />
                                            Security
                                        </CardTitle>
                                        <CardDescription className="mt-1">
                                            Manage your password and account security
                                        </CardDescription>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    {isChangingPassword ? (
                                        <div className="space-y-4 max-w-md">
                                            {/* Current Password */}
                                            <div className="space-y-2">
                                                <Label htmlFor="current-password" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                                    Current Password
                                                </Label>
                                                <div className="relative">
                                                    <Input
                                                        id="current-password"
                                                        type={showCurrentPassword ? 'text' : 'password'}
                                                        value={currentPassword}
                                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                                        placeholder="Enter current password"
                                                        className="h-10 pr-10"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                                                    >
                                                        {showCurrentPassword ?
                                                            <EyeOff className="h-4 w-4" /> :
                                                            <Eye className="h-4 w-4" />
                                                        }
                                                    </button>
                                                </div>
                                            </div>

                                            {/* New Password */}
                                            <div className="space-y-2">
                                                <Label htmlFor="new-password" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                                    New Password
                                                </Label>
                                                <div className="relative">
                                                    <Input
                                                        id="new-password"
                                                        type={showNewPassword ? 'text' : 'password'}
                                                        value={newPassword}
                                                        onChange={(e) => setNewPassword(e.target.value)}
                                                        placeholder="Enter new password (min 6 chars)"
                                                        className="h-10 pr-10"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowNewPassword(!showNewPassword)}
                                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                                                    >
                                                        {showNewPassword ?
                                                            <EyeOff className="h-4 w-4" /> :
                                                            <Eye className="h-4 w-4" />
                                                        }
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Confirm Password */}
                                            <div className="space-y-2">
                                                <Label htmlFor="confirm-password" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                                    Confirm New Password
                                                </Label>
                                                <Input
                                                    id="confirm-password"
                                                    type="password"
                                                    value={confirmPassword}
                                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                                    placeholder="Confirm new password"
                                                    className="h-10"
                                                />
                                                {confirmPassword && newPassword !== confirmPassword && (
                                                    <p className="text-xs text-red-500 flex items-center gap-1 mt-1">
                                                        <AlertTriangle className="h-3 w-3" />
                                                        Passwords do not match
                                                    </p>
                                                )}
                                                {confirmPassword && newPassword === confirmPassword && newPassword.length >= 6 && (
                                                    <p className="text-xs text-green-500 flex items-center gap-1 mt-1">
                                                        <CheckCircle2 className="h-3 w-3" />
                                                        Passwords match
                                                    </p>
                                                )}
                                            </div>

                                            {/* Action Buttons */}
                                            <div className="flex items-center gap-3 pt-2">
                                                <Button
                                                    onClick={handleChangePassword}
                                                    disabled={savingPassword || !currentPassword || !newPassword || newPassword !== confirmPassword}
                                                    className="gap-1.5 bg-amber-600 hover:bg-amber-700"
                                                >
                                                    {savingPassword ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <Lock className="h-4 w-4" />
                                                    )}
                                                    Update Password
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    onClick={() => {
                                                        setIsChangingPassword(false);
                                                        setCurrentPassword('');
                                                        setNewPassword('');
                                                        setConfirmPassword('');
                                                    }}
                                                    disabled={savingPassword}
                                                >
                                                    Cancel
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center">
                                                    <Lock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                                                </div>
                                                <div>
                                                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                                        Password
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        Last updated {profileData?.updatedAt ? formatDate(profileData.updatedAt) : 'Unknown'}
                                                    </p>
                                                </div>
                                            </div>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setIsChangingPassword(true)}
                                                className="gap-1.5"
                                            >
                                                <Lock className="h-3.5 w-3.5" />
                                                Change Password
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Account Info Card */}
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-slate-500" />
                                        Account Timeline
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        {[
                                            {
                                                label: 'Account Created',
                                                date: profileData?.createdAt,
                                                icon: Calendar,
                                                color: 'bg-blue-500'
                                            },
                                            {
                                                label: 'Last Profile Update',
                                                date: profileData?.updatedAt,
                                                icon: Pencil,
                                                color: 'bg-indigo-500'
                                            },
                                            {
                                                label: 'Last Login',
                                                date: profileData?.lastLogin,
                                                icon: Activity,
                                                color: 'bg-green-500'
                                            }
                                        ].map((item, idx) => (
                                            <div key={item.label} className="flex items-center gap-4">
                                                {/* Timeline dot */}
                                                <div className="relative flex flex-col items-center">
                                                    <div className={`h-3 w-3 rounded-full ${item.color} ring-4 ring-white dark:ring-slate-900 relative z-10`} />
                                                    {idx < 2 && (
                                                        <div className="w-px h-8 bg-slate-200 dark:bg-slate-700 absolute top-3" />
                                                    )}
                                                </div>
                                                <div className="flex-1 flex items-center justify-between py-1">
                                                    <span className="text-sm text-slate-700 dark:text-slate-300 font-medium">
                                                        {item.label}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground">
                                                        {formatDate(item.date)}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </Container>
            </div>
        </div>
    );
};

export default Profile;
