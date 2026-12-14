export default function Dropped() {
  return (
    <div className="relative z-10 flex justify-center px-4 pt-3 pb-6 sm:pt-4 sm:pb-8">
      <div className="rush-screen w-full max-w-3xl font-mono text-xs text-[#d8c4ff] sm:text-sm">
        <div className="rush-screen-glass px-6 py-5 sm:px-9 sm:py-6">
          <pre className="text-center text-sm font-bold tracking-wide sm:text-base lg:text-lg">
            * THANK YOU FOR YOUR INTEREST *
          </pre>

          <div className="my-4 h-px w-full bg-[#654095]/50" />

          <p className="leading-relaxed">
            Thank you for your interest in KTP. We appreciate your enthusiasm and dedication through the rush process. Unfortunately, we are unable to accept you into the next round at this time.
          </p>

          <div className="mt-5 border border-dashed border-[#654095] bg-[#211235]/60 p-4 sm:p-5">
            <p className="mb-2 font-bold text-[#7ee08a]">→ Don&apos;t Give Up</p>
            <p className="leading-relaxed opacity-90">
              We encourage you to work on your &ldquo;elevator pitch&rdquo; and reapply during the next rush cycle! This is not where your story ends—it&apos;s just the beginning.
            </p>
            <p className="mt-3 leading-relaxed opacity-80">
              In the meantime, get more involved in tech clubs and communities, work on your technical skills, and connect with more people at Northwestern. We&apos;d love to see what you accomplish!
            </p>
          </div>

          <div className="mt-4 border border-dashed border-[#654095] bg-[#211235]/60 p-4 sm:p-5">
            <p className="mb-2 font-bold text-[#7ee08a]">→ Want Feedback?</p>
            <p className="leading-relaxed opacity-90">
              If you&apos;d like specific feedback on your performance, please fill out the form below and we&apos;ll get back to you when we have the bandwidth:
            </p>
            <a
              className="mt-4 inline-block border border-[#7ee08a] bg-[#7ee08a]/10 px-4 py-2 font-semibold text-[#7ee08a] transition-colors hover:bg-[#7ee08a] hover:text-[#160e27]"
              href="https://docs.google.com/forms/d/e/1FAIpQLSfmNG3iS2jciW7Hv3NmwdMv8TrKpTt-1fZa2B6LA3OM2VaTLA/viewform?usp=header"
              target="_blank"
              rel="noopener noreferrer"
            >
              Request Feedback →
            </a>
          </div>

          <p className="mt-6 text-center text-xs opacity-75 sm:text-sm">
            Good luck on your endeavors, and we hope to see you reapply next cycle!
          </p>
        </div>
      </div>
    </div>
  );
}
