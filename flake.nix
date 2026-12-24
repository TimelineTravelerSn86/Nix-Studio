{
  description = "Nix Studio front-end development environment";

  inputs = {
    # Keep aligned with your NixOS configuration to reuse cached store paths.
    nixpkgs.url = "github:NixOS/nixpkgs/21ea275a7c46";

    # Separate unstable input so Bun and Node match bun.lock and Next.js 15 cleanly.
    nixpkgs-unstable.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
  };

  outputs =
    { nixpkgs, nixpkgs-unstable, ... }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];

      forAllSystems =
        f:
        nixpkgs.lib.genAttrs systems (
          system:
          f {
            pkgs = import nixpkgs { inherit system; };
            unstable = import nixpkgs-unstable { inherit system; };
          }
        );
    in
    {
      devShells = forAllSystems (
        { pkgs, unstable }:
        {
          default = pkgs.mkShell {
            packages = [
              unstable.bun
              unstable.nodejs_24
              pkgs.git
              pkgs.curl
              pkgs.jq
            ];

            env = {
              NEXT_TELEMETRY_DISABLED = "1";
            };

            shellHook = ''
              echo "Nix Studio dev shell — node $(node --version), bun $(bun --version)"
              if [ -n "''${BACKEND_URL:-}" ]; then
                echo "API mode: backend ($BACKEND_URL)"
              else
                echo "API mode: mock preview (set BACKEND_URL to connect to a real backend)"
              fi
              if [ ! -d node_modules ]; then
                echo "Dependencies missing — run: bun install --frozen-lockfile"
              fi
              echo "Commands: bun run dev | npm test | npm run lint | npm run build"
            '';
          };
        }
      );

      formatter = forAllSystems ({ pkgs, ... }: pkgs.nixfmt);
    };
}
