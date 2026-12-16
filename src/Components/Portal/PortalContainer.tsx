import { useState } from "react";
import type { User } from "firebase/auth";
import { Navigate } from "react-router-dom";

import CoffeeChatContent from "@portal/CoffeeChatContent";
import CoffeeChatBackground from "@portal/CoffeeChatBackground";
import SocialGroupBackground from "@portal/SocialGroupBackground";
import SpacewalkBackground from "@portal/SpacewalkBackground";
import NetworkingNightBackground from "@portal/NetworkingNightBackground";
import GroupInterviewContent from "@portal/GroupInterviewContent";
import IndivInterviewContent from "@portal/IndivInterviewContent";
import Steps from "@portal/Steps";
import Dropped from "@portal/Dropped";
import SpaceshipBackground from "@framework/SpaceshipBackground";
import PortalNav from "@framework/PortalNav";
import { ROLE_TABS, useAccess } from "@framework/roles";

import Application from "@portal/Application";
import Congrats from "@portal/Congrats";

const fullNav = ROLE_TABS.rushee;
const smallNav = fullNav.slice(0, 1);

export default function PortalContainer(props: { user: User | null }) {
  const access = useAccess(props.user, true);
  const [activeNav, setActiveNav] = useState("rush");
  if (access && access.role !== "rushee") return <Navigate to="/vote" replace />;

  const userDBEntry = access?.profile;
  const userStage = !userDBEntry ? -1
    : userDBEntry.completed_application ? userDBEntry.stage || 1 : 0;
  const nav = userDBEntry?.completed_application ? fullNav : smallNav;
  const dropped = userDBEntry?.dropped;
  return (
    <>
      <div className="ktp-rush relative flex-1">
        {!dropped && userStage === 1 && activeNav === "rush" ? (
          <NetworkingNightBackground />
        ) : !dropped && userStage === 2 && activeNav === "rush" ? (
          <CoffeeChatBackground />
        ) : !dropped && userStage === 3 && activeNav === "rush" ? (
          <SocialGroupBackground />
        ) : !dropped && userStage === 4 && activeNav === "rush" ? (
          <SpacewalkBackground />
        ) : (
          <SpaceshipBackground variant="page" showShip={!dropped && userStage !== 5} />
        )}
        {userStage !== 5 && userStage !== -1 && !dropped && (
          <PortalNav
            tabs={nav}
            active={activeNav}
            onSelect={setActiveNav}
            pfp={userDBEntry?.PfpURL}
            name={userDBEntry?.fullName}
            email={userDBEntry?.email}
          />
        )}

        <div className={`rush-main relative z-10 py-6 bg-gray-100 ${(userStage === 2 || userStage === 4) && activeNav === "rush" ? "pointer-events-none" : ""}`}>
          <header>
            <div className="hidden mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-gray-900">
                Rush Portal
              </h1>
            </div>
          </header>
          {!dropped && activeNav==="rush" && (
            <main>
              {userStage === -1 && (
                <div className="flex justify-center"><div className="sm:px-6 lg:px-8 h-screen">
                  <h1 className="text-2xl font-bold">Loading...</h1>
                </div></div>
              )}
              <div className="mx-auto max-w-7xl sm:px-6 lg:px-8 mb-2">
                {userStage > 0 && userStage !== 5 && <Steps stage={userStage} />}
              </div>
              {userStage === 0 && <Application user={props.user} userEntry={userDBEntry} readonly={false}/>}
              {userStage === 2 && <CoffeeChatContent userDBEntry={userDBEntry}/>}
              {userStage === 3 && <GroupInterviewContent userDBEntry={userDBEntry}/>}
              {userStage === 4 && <IndivInterviewContent userDBEntry={userDBEntry} />}
              {userStage === 5 && <Congrats/>}
            </main>
          )}
          {!dropped && activeNav==="application" && (
            <Application user={props.user} userEntry={userDBEntry} readonly={true}/>
          )}
        </div>
        {dropped && (<Dropped />)}
      </div>
    </>
  );
}
