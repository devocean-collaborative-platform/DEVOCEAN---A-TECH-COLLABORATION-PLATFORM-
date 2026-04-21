import { SignUp } from '@clerk/nextjs';

export default function SignUpPage() {
  return (
    <SignUp
      appearance={{
        elements: {
          formButtonPrimary: 
            'bg-[#7B2FFF] hover:bg-[#6A25E8] text-white shadow-[0_0_20px_rgba(123,47,255,0.4)] transition-all duration-300',
          card: 'bg-[#0D0D0D] border border-white/10 shadow-2xl shadow-[#7B2FFF]/10',
          headerTitle: 'text-white font-bold',
          headerSubtitle: 'text-gray-400',
          socialButtonsBlockButton: 'bg-white/5 border border-white/10 hover:bg-white/10 text-white',
          socialButtonsBlockButtonText: 'text-gray-200',
          dividerLine: 'bg-white/10',
          dividerText: 'text-gray-500',
          formFieldLabel: 'text-gray-300',
          formFieldInput: 'bg-black border border-white/10 text-white focus:border-[#7B2FFF]',
          footerActionText: 'text-gray-400',
          footerActionLink: 'text-[#00D4FF] hover:text-[#00B4D8]',
        },
      }}
    />
  );
}
