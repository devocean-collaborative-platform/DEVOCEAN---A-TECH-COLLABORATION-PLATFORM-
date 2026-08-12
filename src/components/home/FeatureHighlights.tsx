import Image from "next/image";
import { Manrope, Lexend, Nunito_Sans } from "next/font/google";

const manrope = Manrope({ subsets: ["latin"] });
const lexend = Lexend({ subsets: ["latin"] });
const nunito = Nunito_Sans({ subsets: ["latin"] });

export function FeatureHighlights() {
  const features = [
    {
      title: "Your Professional Developer Profile",
      description: "Build a standout dashboard that showcases your unique expertise. Highlight your domains, display your project history, and set up your workspace options. Your developer profile serves as your digital resume, making it easier than ever to collaborate with the right people and find projects that match your skills perfectly.",
      image: "/image_copy_32.png",
      imageRight: false,
    },
    {
      title: "Manage Your Active Teams Seamlessly",
      description: "Dive into your ongoing collaborations with ease. The Active Team dashboard provides a comprehensive overview of your current projects. You can create new active teams, invite members based on their specific expertise, and track your collective progress all in one centralized hub. Empower your workflow and keep everyone aligned toward your goals.",
      image: "/Screenshot 2026-07-12 220120.png",
      imageRight: true,
    },
    {
      title: "Your Dedicated Project Workspace",
      description: "Step inside a workspace tailored for productivity. Here, every project detail is organized, from shared resources to active discussions. Collaborate in real-time, share files securely, and manage tasks efficiently. This immersive environment ensures that your team has everything they need to execute projects flawlessly from start to finish.",
      image: "/Screenshot 2026-07-12 220632.png",
      imageRight: false,
    },
    {
      title: "Gather and Share Valuable Opinions",
      description: "Collaboration thrives on communication. The Opinions page is designed to foster open dialogue, allowing team members to share insights, vote on key decisions, and provide constructive feedback. Engage with your peers, discuss project directions, and ensure that every voice is heard before finalizing your next big move.",
      image: "/Screenshot 2026-07-12 215942.png",
      imageRight: true,
    },
    {
      title: "Discover and Connect in the Expertise Hub",
      description: "Finding the right talent is crucial for success. The Expertise Hub allows you to showcase your professional profile, explore diverse skill sets, and connect with industry experts. Whether you're looking for a specific skill to complete your team or offering your own expertise to exciting new projects, this hub is your gateway to endless opportunities.",
      image: "/Screenshot 2026-07-12 220749.png",
      imageRight: false,
    },
  ];

  return (
    <section className={`py-24 bg-background ${manrope.className}`}>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        <div className="mb-24 text-center">
          <h2 className={`text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-white tracking-tight uppercase ${lexend.className}`}>
            REASON TO CHOOSE <span className="text-[#00FFFF]">DEVOCEAN</span>
          </h2>
        </div>
        <div className="space-y-24">
          {features.map((feature, index) => (
            <div
              key={index}
              className={`flex flex-col gap-20 lg:gap-16 items-center ${
                feature.imageRight ? "lg:flex-row" : "lg:flex-row-reverse"
              }`}
            >
              {/* Content */}
              <div className="w-full lg:w-1/2 space-y-4 order-1 lg:order-none pt-4 lg:pt-0">
                <h2 className={`text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold text-foreground ${nunito.className}`}>
                  {feature.title}
                </h2>
                <p className="text-xs sm:text-sm md:text-base text-muted-foreground leading-relaxed" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  {feature.description}
                </p>
              </div>

              {/* Image */}
              <div className="w-full lg:w-[60%] order-2 lg:order-none">
                <div className="rounded-xl border-[10px] border-[#616569] bg-transparent p-1 shadow-2xl">
                  <Image
                    src={feature.image}
                    alt={feature.title}
                    width={1200}
                    height={800}
                    className="w-full h-auto object-contain rounded-lg"
                    sizes="(max-width: 768px) 100vw, 60vw"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
