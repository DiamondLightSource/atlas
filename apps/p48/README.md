# `@atlas/p48`

## Running the ARPES page locally

The ARPES explore page (`/arpes/explore`) gets its plots from a
[davidia](https://github.com/DiamondLightSource/davidia) plot server. In development, Vite proxies
`/api/davidia` to `localhost:8000`, so forward the beamline's server to that port (this needs access to
the `p48-beamline` namespace on Pollux):

```bash
kubectl -n p48-beamline port-forward svc/davidia-server 8000:8000
```

Then, in another terminal, run `pnpm dev`, open the ARPES page and log in.

Each browser tab gets its own plots, so you won't change what beamline users see. The server's CPU and
memory are shared with them, though, and each open tab loads the data (~440 MiB), so keep only a few
tabs open.
