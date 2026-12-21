'use strict';

module.exports = [
  { key: 'buildnivo', port: 4009, images: [
    { role: 'front', image: 'app-buildnivo-dev', repository: 'dev/app-buildnivo' },
    { role: 'api', image: 'api-buildnivo-dev', repository: 'dev/api-buildnivo' },
  ] },
  { key: 'bvtech', port: 4001, images: [
    { role: 'front', image: 'bluevaloris-tech', repository: 'dev/bluevaloris-tech' },
    { role: 'api', image: 'bv-tech-api', repository: 'dev/bv-tech-api' },
  ] },
  { key: 'bvbusiness', port: 4002, images: [
    { role: 'front', image: 'bvb-frontend-staging', repository: 'staging/bvb-frontend' },
    { role: 'api', image: 'bvb-back-staging', repository: 'staging/bvb-back' },
  ] },
  { key: 'bvinvest', port: 4003, images: [
    { role: 'front', image: 'bluevaloris-invest-frontend', repository: 'dev/bluevaloris-invest-frontend' },
    { role: 'api', image: 'bluevaloris-invest-backend', repository: 'dev/bluevaloris-invest-backend' },
  ] },
  { key: 'emiragate', port: 4004, images: [
    { role: 'front', image: 'emiragate-frontend-dev', repository: 'dev/emiragate-frontend' },
    { role: 'api', image: 'emiragate-api', repository: 'dev/emiragate-api' },
  ] },
  { key: 'bvportage', port: 4005, images: [
    { role: 'front', image: 'bluevaloris-portage-app-v1-staging', repository: 'dev/bluevaloris-portage-app-v1' },
    { role: 'api', image: 'bluevaloris-portage-api-v1', repository: 'dev/bluevaloris-portage-api-v1' },
  ] },
  { key: 'bvportageFreelance', port: 4006, images: [
    { role: 'front', image: 'bluevaloris-portage-app-v1-staging', repository: 'dev/bluevaloris-portage-app-v1' },
    { role: 'api', image: 'bluevaloris-portage-api-v1', repository: 'dev/bluevaloris-portage-api-v1' },
  ] },
  { key: 'creerailleurs', port: 4007, images: [
    { role: 'front', image: 'creerailleurs-front-dev', repository: 'dev/creerailleurs-front' },
    { role: 'api', image: 'creerailleurs-api-devprod', repository: 'dev/creerailleurs-api' },
  ] },
  { key: 'launchpad', port: 4008, images: [
    { role: 'front', image: 'bluevaloris-tech-staging', repository: 'staging/bluevaloris-tech' },
    { role: 'api', image: 'bv-tech-api-staging', repository: 'staging/bv-tech-api' },
  ] },
];
