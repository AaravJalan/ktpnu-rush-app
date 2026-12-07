export default function Dropped() {
  return (
    <div className="relative z-10 bg-transparent py-10 px-4 sm:px-6 sm:pt-12 sm:pb-8 lg:px-8 flex items-start justify-center">
      <div className="mx-auto max-w-3xl w-full rounded-3xl border border-blue-200 bg-white px-5 pt-10 pb-8 sm:px-10 sm:pt-12 sm:pb-10 text-center shadow-lg">
        <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
          Thank You for Your Interest
        </h2>

        <div className="mt-8 space-y-6 text-left">
          <div className="rounded-2xl bg-[#f0eaf8] border border-[#c4b4d8] px-6 py-6 sm:px-8 sm:py-8">
            <p className="text-lg leading-8 text-[#302938]">
              Thank you for your interest in KTP. We appreciate your enthusiasm and dedication through the rush process. Unfortunately, we are unable to accept you into the next round at this time.
            </p>
          </div>

          <div className="rounded-2xl bg-[#f0eaf8] border border-[#c4b4d8] px-6 py-6 sm:px-8 sm:py-8">
            <h3 className="text-xl font-bold text-[#211235] mb-4">Don't Give Up</h3>
            <p className="text-base leading-7 text-[#302938] mb-4">
              We encourage you to work on your "elevator pitch" and reapply during the next rush cycle in the spring! This is not where your story ends—it's just the beginning.
            </p>
            <p className="text-sm text-[#302938]">
              In the meantime, get more involved in tech clubs and communities, work on your technical skills, and connect with more people at Northwestern. We'd love to see what you accomplish!
            </p>
          </div>

          <div className="rounded-2xl bg-[#f0eaf8] border border-[#c4b4d8] px-6 py-6 sm:px-8 sm:py-8">
            <p className="text-base font-semibold text-[#211235] mb-3">
              Want Feedback?
            </p>
            <p className="text-[#302938] mb-4">
              If you'd like specific feedback on your performance, please fill out the form below and we'll get back to you when we have the bandwidth:
            </p>
            <a
              className="inline-block mt-4 px-6 py-3 bg-[#4e2a84] text-white font-semibold rounded-lg hover:bg-[#654095] transition-colors"
              href="https://docs.google.com/forms/d/e/1FAIpQLSfmNG3iS2jciW7Hv3NmwdMv8TrKpTt-1fZa2B6LA3OM2VaTLA/viewform?usp=header"
              target="_blank"
              rel="noopener noreferrer"
            >
              Request Feedback →
            </a>
          </div>
        </div>

        <p className="mt-12 text-[#302938]">
          Good luck on your endeavors, and we hope to see you reapply next cycle!
        </p>
      </div>
    </div>
  );
}
