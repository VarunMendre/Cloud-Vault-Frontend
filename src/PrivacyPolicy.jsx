import { Shield, Lock, Eye, FileText, Mail, ChevronRight, ShieldCheck, Clock } from 'lucide-react';
import './PublicInfoPages.css';

const policySections = [
    {
        icon: Eye,
        title: '1. Who we are and this policy',
        paragraphs: [
            'CloudVault is a file-storage and sharing service operated from Maharashtra, India. This policy explains what information we collect, why we use it, when service providers process it, and the choices available to you.',
            'This policy applies when you visit https://cloudvault.varunmendre.cloud or use the CloudVault application at https://app.cloudvault.varunmendre.cloud. Google sign-in and Google Drive import are separate features: signing in with Google does not by itself grant CloudVault access to your Drive.',
        ],
    },
    {
        icon: FileText,
        title: '2. Information we collect',
        paragraphs: [
            'Information you provide includes your name, email address, password, one-time verification codes, support messages, files, and information you enter when sharing content or managing your account.',
            'For email/password accounts, passwords are stored as bcrypt hashes rather than in plain text. One-time verification codes are stored temporarily and configured to expire after 10 minutes; database cleanup can take additional time.',
            'If you choose Google sign-in, CloudVault receives and verifies an identity token and uses your Google account name, email address, and profile picture to create or sign in to your CloudVault account. CloudVault does not use this sign-in flow to read your Google Drive.',
            'If you choose GitHub sign-in, CloudVault uses the authorization response to obtain your GitHub name, avatar, and primary email when available. GitHub sign-in is available only when configured for the application.',
            'CloudVault stores file and folder names, file type and size, folder relationships, ownership, sharing permissions, subscription-related status, and other information needed to operate your account. Files you upload or import are stored as content in CloudVault storage.',
            'Our application and hosting providers may process operational information such as IP address, request time, browser or device details, and error or security events to operate, protect, and troubleshoot the service.',
        ],
    },
    {
        icon: ShieldCheck,
        title: '3. Google Drive data and Google API use',
        paragraphs: [
            'Google Drive import is optional and starts only when you choose the import feature and authorize it. The feature requests the Google Drive drive.file scope and presents a Google Picker so you can choose files. It is not an automatic Drive synchronization service.',
            'For each file you select, CloudVault uses the temporary Google access token to retrieve the selected file’s content and necessary metadata, such as its name, MIME type, and size. The file content is then copied into your CloudVault storage, and related file metadata is saved to your CloudVault account. CloudVault does not modify or delete the original Google Drive file.',
            'The access token is used to complete the requested import and is not intentionally stored in CloudVault’s account database. CloudVault does not use Google user data or imported Drive content for advertising, sell it, or use it to train general-purpose AI or machine-learning models.',
            'CloudVault is a file storage and sharing service, not an AI image-generation service. Google APIs are not used to generate, alter, or distribute AI-generated non-consensual intimate imagery (NCII). Use of CloudVault to create, upload, store, or share non-consensual intimate imagery, including AI-generated imagery, is prohibited.',
            'CloudVault’s access to and use of information received from Google APIs complies with the Google API Services User Data Policy, including its Limited Use requirements. Google’s own privacy policy and account settings also apply to Google’s processing of your data.',
        ],
    },
    {
        icon: Eye,
        title: '4. How we use information',
        paragraphs: [
            'We use information to create and secure accounts; authenticate users; deliver storage, upload, download, import, and sharing features; enforce storage and subscription limits; send requested verification and service emails; process subscription events; provide customer support; prevent abuse; and maintain and troubleshoot CloudVault.',
            'We use file metadata to organize your files, calculate storage usage, support search and sharing, and provide previews or downloads. We access file content to provide the storage and file operations you request.',
        ],
    },
    {
        icon: Lock,
        title: '5. Cookies, sessions, and security',
        paragraphs: [
            'When you sign in, CloudVault uses a signed, HttpOnly, Secure session cookie in production. Session records are held in the application’s Redis service and are configured to expire after seven days. The cookie is necessary to keep you signed in and authenticate requests.',
            'CloudVault uses HTTPS/TLS for connections to the service. Files are stored in an Amazon S3 bucket in the AWS Asia Pacific (Mumbai) region and delivered through controlled, time-limited signed URLs. We use technical safeguards such as password hashing, access controls, and security monitoring. No method of transmission or storage can be guaranteed to be completely secure.',
        ],
    },
    {
        icon: FileText,
        title: '6. Sharing and service providers',
        paragraphs: [
            'CloudVault does not make your files public by default. If you choose to share a file or folder, we process the recipient, permission, and link information needed to provide the sharing feature. Anyone with a link you intentionally enable may be able to access the shared item according to its configured permissions.',
            'We use service providers to operate CloudVault: Amazon Web Services for application hosting, API delivery, file storage, and content delivery; MongoDB and Redis services for application data and sessions; Resend for verification and service emails; and Razorpay for subscription checkout and payment processing. Google processes sign-in or Drive requests when you use those features, and GitHub processes sign-in when you use that feature.',
            'These providers process information as needed to deliver their services to CloudVault and are also governed by their own privacy terms. CloudVault stores subscription identifiers, plan status, and related subscription records; payment processing is provided by Razorpay.',
            'CloudVault does not sell personal information. We may disclose information when required by law, to protect users or the service, or to investigate abuse or security incidents.',
        ],
    },
    {
        icon: Clock,
        title: '7. Retention and deletion',
        paragraphs: [
            'We retain account information and stored content while needed to provide the service. You can delete individual files using CloudVault features. To request account closure or deletion of personal information, contact us using the address below; we may need to verify your request.',
            'We will review and fulfill verified deletion requests as applicable. Some information may be retained when necessary for legal obligations, payment or dispute records, security, or service integrity. Copies in provider backups or operational logs may persist for a limited period under those providers’ retention processes.',
            'Revoking Google access in your Google Account stops future authorization, but it does not delete a file already imported into CloudVault. Delete the imported copy from CloudVault or contact us to request deletion.',
        ],
    },
    {
        icon: ShieldCheck,
        title: '8. Your choices and privacy requests',
        paragraphs: [
            'You can choose whether to use Google sign-in, GitHub sign-in, or Google Drive import. You can revoke Google or GitHub authorization through the relevant provider’s account settings. You may request access to, correction of, or deletion of your personal information by contacting us.',
            'Depending on your location and applicable law, you may have additional privacy rights. We will respond to verified requests as required by applicable law.',
        ],
    },
    {
        icon: FileText,
        title: '9. Changes to this policy',
        paragraphs: [
            'We may update this policy when CloudVault’s features, service providers, or legal obligations change. The updated date below indicates when this page was most recently revised. Material changes will be reflected on this page.',
        ],
    },
];

const PrivacyPolicy = () => {
    return (
        <div className="public-info-page">
            <div className="public-info-container">
                <div className="public-info-header">
                    <div className="public-info-header-icon">
                        <Shield className="w-6 h-6 text-[#66B2D6]" />
                    </div>
                    <div>
                        <h2 className="text-xs font-black text-[#66B2D6] uppercase tracking-[0.3em] mb-1">Privacy and data</h2>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400">
                            <Clock className="w-3 h-3" />
                            UPDATED: DEC 28, 2026
                        </div>
                    </div>
                </div>

                <div className="public-info-card">
                    <div className="public-info-card-body">
                        <h1 className="text-4xl font-bold text-gray-900 tracking-tight mb-4">CloudVault Privacy Policy</h1>
                        <p className="text-sm font-medium text-gray-500 leading-relaxed mb-12">
                            This policy describes the information CloudVault collects and how it is used, stored, shared, and deleted.
                        </p>

                        <div className="public-info-sections space-y-12">
                            {policySections.map(({ icon: Icon, title, paragraphs }) => (
                                <section className="group" key={title}>
                                    <div className="flex items-center gap-4 mb-6">
                                        <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center border border-gray-100 group-hover:border-[#66B2D6]/30 transition-colors">
                                            <Icon className="w-5 h-5 text-gray-400 group-hover:text-[#66B2D6] transition-colors" />
                                        </div>
                                        <h2 className="text-xl font-bold text-gray-900 tracking-tight">{title}</h2>
                                    </div>
                                    <div className="pl-14 space-y-4">
                                        {paragraphs.map((paragraph) => (
                                            <p className="text-sm font-medium text-gray-600 leading-relaxed" key={paragraph}>
                                                {paragraph}
                                            </p>
                                        ))}
                                    </div>
                                </section>
                            ))}
                        </div>

                        <div className="public-info-callout mt-20 pt-12 border-t border-gray-100">
                            <div className="bg-gray-50 rounded-3xl p-8 flex flex-col md:flex-row items-center justify-between gap-8 border border-gray-100">
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900 tracking-tight mb-1">Privacy questions or requests</h3>
                                    <p className="text-xs font-bold text-gray-500">Contact CloudVault support about your information.</p>
                                </div>
                                <a
                                    href="mailto:varunmm0404@gmail.com"
                                    className="flex items-center gap-3 px-8 py-4 bg-white border border-gray-200 rounded-2xl hover:border-[#66B2D6]/40 hover:shadow-lg hover:shadow-[#66B2D6]/5 transition-all group"
                                >
                                    <Mail className="w-5 h-5 text-[#66B2D6]" />
                                    <span className="text-xs font-black text-gray-900 uppercase tracking-widest">Contact support</span>
                                    <ChevronRight className="w-4 h-4 text-gray-300 group-hover:translate-x-1 transition-transform" />
                                </a>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="public-info-footer text-center pt-8">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">CloudVault Privacy Policy</p>
                </div>
            </div>
        </div>
    );
};

export default PrivacyPolicy;
