import { PaperClipIcon, BriefcaseIcon } from "@heroicons/react/20/solid";
const GRADE_LABELS: Record<string, string> = {
  "First Year": "Freshman",
  "Second Year": "Sophomore",
  "Third Year": "Junior",
  "Fourth Year": "Senior",
};

export default function ApplicantDetails(props: {
  user: ProfileType;
  hideAvatar?: boolean;
}) {
  const { user } = props;
  const details = [
    ["Full name", user.fullName, "hidden"],
    ["Email Address", user.email, "max-md:col-span-full"],
    ["Gender", user.gender || "—", "max-md:col-span-7"],
    ["Grade", GRADE_LABELS[user.grade] || user.grade || "—", "max-md:col-span-5"],
    ["Major", user.major, "max-md:col-span-7"],
    ["Minor", user.minor || "None", "max-md:col-span-5"],
    ["GPA", user.gpa, "max-md:col-span-7"],
    ["Hometown", user.hometown, "max-md:col-span-5"],
  ];

  return (
    <div className="overflow-hidden bg-white shadow-sm sm:rounded-lg">
      {!props.hideAvatar && (
        <div className="flex justify-center pt-2 pb-6">
          <img
            src={props.user.PfpURL}
            alt={props.user.fullName ? `${props.user.fullName} profile` : "Applicant profile"}
            className="w-1/4 object-cover aspect-square rounded-full"
          ></img>
        </div>
      )}
      <div className="border-t border-gray-200 px-4 md:px-0">
        <dl className="grid grid-cols-12 gap-x-4 gap-y-3 border-b border-gray-200 py-3 md:block md:divide-y md:divide-gray-200 md:py-0">
          {details.map(([label, value, mobileClass = ""]) => (
            <div key={label} className={`${mobileClass} min-w-0 md:grid md:grid-cols-3 md:gap-4 md:px-6 md:py-5`}>
              <dt className="text-sm font-medium text-gray-500">{label}</dt>
              <dd className="mt-1 text-sm wrap-anywhere text-gray-900 md:col-span-2 md:mt-0">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <dl className="divide-y divide-gray-200">
          <div className="py-2.5 md:grid md:grid-cols-3 md:gap-4 md:py-5 md:px-6">
            <dt className="text-sm font-medium text-gray-500">
              Briefly describe your tech interest
            </dt>
            <dd className="mt-1 text-sm text-gray-900 md:col-span-2 md:mt-0">
              {props.user.techInterest}
            </dd>
          </div>
          <div className="py-2.5 md:grid md:grid-cols-3 md:gap-4 md:py-5 md:px-6">
            <dt className="text-sm font-medium text-gray-500">
              Why do you want to join KTP?
            </dt>
            <dd className="mt-1 text-sm text-gray-900 md:col-span-2 md:mt-0">
              {props.user.whyKTP}
            </dd>
          </div>
          <div className="py-2.5 md:grid md:grid-cols-3 md:gap-4 md:py-5 md:px-6">
            <dt className="text-sm font-medium text-gray-500">
              What is a brand or company you resonate with?
            </dt>
            <dd className="mt-1 text-sm text-gray-900 md:col-span-2 md:mt-0">
              {props.user.brandCompany}
            </dd>
          </div>
          <div className="py-2.5 md:grid md:grid-cols-3 md:gap-4 md:py-5 md:px-6">
            <dt className="text-sm font-medium text-gray-500">
              What do you believe has been the most influential scientific/technological breakthrough of the last 100 years and why?
            </dt>
            <dd className="mt-1 text-sm text-gray-900 md:col-span-2 md:mt-0">
              {props.user.scientificBreakthrough}
            </dd>
          </div>
          <div className="py-2.5 md:grid md:grid-cols-3 md:gap-4 md:py-5 md:px-6">
            <dt className="text-sm font-medium text-gray-500">
              What is a passion of yours, unrelated to your major/classes/tech, that you would love to teach a class about?
            </dt>
            <dd className="mt-1 text-sm text-gray-900 md:col-span-2 md:mt-0">
              {props.user.passion}
            </dd>
          </div>
          <div className="py-2.5 md:grid md:grid-cols-3 md:gap-4 md:py-5 md:px-6">
            <dt className="text-sm font-medium text-gray-500">
              Tell us a fun fact about yourself.
            </dt>
            <dd className="mt-1 text-sm text-gray-900 md:col-span-2 md:mt-0">
              {props.user.funFact}
            </dd>
          </div>
          <div className="py-2.5 md:grid md:grid-cols-3 md:gap-4 md:py-5 md:px-6">
            <dt className="text-sm font-medium text-gray-500">Links</dt>
            <dd className="mt-1 text-sm text-gray-900 md:col-span-2 md:mt-0">
              <ul
                className="divide-y divide-gray-200 rounded-md border border-gray-200"
              >
                <li className="flex items-center justify-between py-3 pl-3 pr-4 text-sm">
                  <div className="flex w-0 flex-1 items-center">
                    <PaperClipIcon
                      className="h-5 w-5 shrink-0 text-gray-400"
                      aria-hidden="true"
                    />
                    <span className="ml-2 w-0 flex-1 truncate">Resume</span>
                  </div>
                  <div className="ml-4 shrink-0">
                    <a
                      href={props.user.ResumeURL}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-blue-700 hover:text-blue-600"
                    >
                      View
                    </a>
                  </div>
                </li>
                <li className="flex items-center justify-between py-3 pl-3 pr-4 text-sm">
                  <div className="flex w-0 flex-1 items-center">
                    <BriefcaseIcon
                      className="h-5 w-5 shrink-0 text-gray-400"
                      aria-hidden="true"
                    />
                    <span className="ml-2 w-0 flex-1 truncate">LinkedIn</span>
                  </div>
                  <div className="ml-4 shrink-0">
                    <a
                      href={"https://linkedin.com/in/" + props.user.linkedinURL}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-blue-700 hover:text-blue-600"
                    >
                      View
                    </a>
                  </div>
                </li>
              </ul>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
